"""Celery tasks (optional path: JOB_BACKEND=celery, needs Valkey + a worker). The default is the
in-process runner in less_api.jobs. Each task runs its async body in a fresh event loop with a
NullPool engine (safe under --pool=threads). Job rows are not updated from the worker."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Awaitable, Callable
from typing import Any, TypeVar

from sqlalchemy.ext.asyncio import AsyncSession

from less_api.clients.ml import MLServiceClient
from less_api.config import get_settings
from less_api.db.session import create_engine, create_session_factory
from less_api.llm import ModelRouter
from less_api.llm.recorder import DBRecorder
from less_api.logging import configure_logging, get_logger
from less_api.modules.document_intelligence.service import analyse_document_version
from less_api.modules.generation.service import generate_brochure as generate_brochure_impl
from less_api.modules.ingestion.service import ingest_document as ingest_document_impl
from less_api.retrieval.hybrid import HybridRetriever
from less_api.storage import build_storage
from less_api.worker.celery_app import celery_app

log = get_logger(__name__)
T = TypeVar("T")


class WorkerContext:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.engine = create_engine(self.settings, null_pool=True)
        self.factory = create_session_factory(self.engine)
        self.router = ModelRouter(self.settings, recorder=DBRecorder(self.factory))
        self.ml = MLServiceClient(self.settings)
        self.storage = build_storage(self.settings)

    async def aclose(self) -> None:
        await self.router.aclose()
        await self.ml.aclose()
        await self.engine.dispose()


def run[T](body: Callable[[WorkerContext, AsyncSession], Awaitable[T]]) -> T:
    async def main() -> T:
        ctx = WorkerContext()
        try:
            async with ctx.factory() as session:
                return await body(ctx, session)
        finally:
            await ctx.aclose()

    return asyncio.run(main())


@celery_app.on_after_configure.connect
def _setup_logging(sender: Any, **_: Any) -> None:
    s = get_settings()
    configure_logging(s.log_level, s.log_json)


@celery_app.task(name="less.ingest_document", bind=True, max_retries=2, default_retry_delay=30)
def ingest_document(self: Any, document_id: str) -> str:
    async def body(ctx: WorkerContext, db: AsyncSession) -> uuid.UUID:
        return await ingest_document_impl(
            db,
            document_id=uuid.UUID(document_id),
            storage=ctx.storage,
            ml=ctx.ml,
            router=ctx.router,
        )

    version_id = run(body)
    if get_settings().auto_analyse:
        analyse_document.delay(str(version_id))
    return str(version_id)


@celery_app.task(name="less.analyse_document")
def analyse_document(document_version_id: str) -> dict[str, Any]:
    async def body(ctx: WorkerContext, db: AsyncSession) -> dict[str, Any]:
        s = ctx.settings
        return await analyse_document_version(
            ctx.factory,
            ctx.router,
            HybridRetriever(ctx.router, ctx.ml, s),
            uuid.UUID(document_version_id),
            roles=list(s.analysis_roles),
            llm_max_chunks=s.furrow_llm_max_chunks,
        )

    return run(body)


@celery_app.task(name="less.generate_brochure")
def generate_brochure(brochure_id: str) -> int:
    async def body(ctx: WorkerContext, db: AsyncSession) -> int:
        return await generate_brochure_impl(db, ctx.router, uuid.UUID(brochure_id))

    return run(body)
