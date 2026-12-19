"""Background jobs without Valkey/Celery.

`JobRunner.submit()` records a row in `jobs` and then runs the coroutine:
- backend "inprocess": as an asyncio task in the API process (default; nothing else to run),
- backend "inline": awaited before the request returns (tests, scripts),
- backend "celery": handed to the Celery worker by task name (needs Valkey + a worker).

LLM-heavy jobs share one semaphore (`job_concurrency`, default 1): a 7B model on one Mac GPU
serves one stream at a time, so running three brochure generations in parallel would only
make each slower and starve reader chat.
"""

from __future__ import annotations

import asyncio
import contextlib
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from less_api.db.models import Brochure, Document, DocumentAnalysis, Job
from less_api.logging import get_logger
from less_api.queue import TaskQueue

log = get_logger(__name__)

JobBody = Callable[[], Awaitable[dict[str, Any] | None]]

CELERY_TASKS = {
    "ingest": "less.ingest_document",
    "analyse": "less.analyse_document",
    "generate": "less.generate_brochure",
}


class JobRunner:
    def __init__(
        self,
        factory: async_sessionmaker[AsyncSession],
        *,
        backend: str = "inprocess",
        concurrency: int = 1,
        celery: TaskQueue | None = None,
    ) -> None:
        self._factory = factory
        self.backend = backend
        self._sem = asyncio.Semaphore(max(1, concurrency))
        self._tasks: set[asyncio.Task[None]] = set()
        self._celery = celery

    async def submit(
        self,
        kind: str,
        body: JobBody,
        *,
        target_id: uuid.UUID | None,
        org_id: uuid.UUID | None,
        celery_arg: str | None = None,
    ) -> uuid.UUID:
        job_id = uuid.uuid4()
        async with self._factory() as db:
            db.add(
                Job(
                    id=job_id,
                    organisation_id=org_id,
                    kind=kind,
                    target_id=target_id,
                    status="queued",
                    backend=self.backend,
                )
            )
            await db.commit()
        if self.backend == "celery" and self._celery is not None and kind in CELERY_TASKS:
            await self._celery.enqueue(CELERY_TASKS[kind], celery_arg or str(target_id))
            return job_id
        if self.backend == "inline":
            await self._run(job_id, kind, body)
        else:
            task = asyncio.create_task(self._run(job_id, kind, body), name=f"job:{kind}:{job_id}")
            self._tasks.add(task)
            task.add_done_callback(self._tasks.discard)
        return job_id

    async def _set(self, job_id: uuid.UUID, **values: Any) -> None:
        try:
            async with self._factory() as db:
                await db.execute(update(Job).where(Job.id == job_id).values(**values))
                await db.commit()
        except Exception:
            log.warning("job_status_update_failed", job_id=str(job_id), exc_info=True)

    async def _run(self, job_id: uuid.UUID, kind: str, body: JobBody) -> None:
        # Inline jobs may chain other inline jobs (ingest -> analyse): no semaphore, no deadlock.
        guard = self._sem if self.backend != "inline" else contextlib.nullcontext()
        async with guard:
            await self._set(job_id, status="running", started_at=datetime.now(UTC))
            try:
                result = await body()
            except asyncio.CancelledError:
                await self._set(
                    job_id,
                    status="failed",
                    error="cancelled (API shutdown)",
                    finished_at=datetime.now(UTC),
                )
                raise
            except Exception as exc:
                log.exception("job_failed", job_id=str(job_id), kind=kind)
                await self._set(
                    job_id,
                    status="failed",
                    error=f"{exc.__class__.__name__}: {exc}"[:2000],
                    finished_at=datetime.now(UTC),
                )
                return
            await self._set(
                job_id,
                status="succeeded",
                result=result or {},
                finished_at=datetime.now(UTC),
            )

    async def drain(self, wait_s: float = 30.0) -> None:
        """Wait for running jobs (tests and graceful shutdown)."""
        if self._tasks:
            await asyncio.wait(list(self._tasks), timeout=wait_s)

    async def aclose(self) -> None:
        for t in list(self._tasks):
            t.cancel()
        if self._tasks:
            await asyncio.gather(*self._tasks, return_exceptions=True)

    async def recover_interrupted(self) -> int:
        """In-process jobs die with the process: mark leftovers failed so the UI stops polling."""
        if self.backend == "celery":
            return 0
        msg = "interrupted: the API restarted while this job was running"
        async with self._factory() as db:
            res = await db.execute(
                update(Job)
                .where(Job.status.in_(("queued", "running")), Job.backend != "celery")
                .values(status="failed", error=msg, finished_at=datetime.now(UTC))
            )
            await db.execute(
                update(Document)
                .where(Document.status.in_(("uploaded", "processing")))
                .values(status="failed", error=msg)
            )
            await db.execute(
                update(DocumentAnalysis)
                .where(DocumentAnalysis.status.in_(("pending", "running")))
                .values(status="failed", error=msg)
            )
            await db.execute(
                update(Brochure)
                .where(Brochure.generation_status.in_(("pending", "running")))
                .values(generation_status="failed", generation_error=msg)
            )
            await db.commit()
        n: int = getattr(res, "rowcount", 0) or 0
        return n
