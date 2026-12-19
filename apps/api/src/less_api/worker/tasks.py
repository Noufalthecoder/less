"""Celery tasks. Each task runs its async body in a fresh event loop with a NullPool engine
(safe under --pool=threads)."""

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
from less_api.modules.furrow.service import analyse_version
from less_api.modules.generation.service import generate_brochure as generate_brochure_impl
from less_api.modules.ingestion.service import ingest_document as ingest_document_impl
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
    analyse_friction.delay(str(version_id))
    return str(version_id)


@celery_app.task(name="less.analyse_friction")
def analyse_friction(document_version_id: str) -> int:
    async def body(ctx: WorkerContext, db: AsyncSession) -> int:
        return await analyse_version(db, ctx.router, uuid.UUID(document_version_id))

    return run(body)


@celery_app.task(name="less.generate_brochure")
def generate_brochure(brochure_id: str) -> int:
    async def body(ctx: WorkerContext, db: AsyncSession) -> int:
        return await generate_brochure_impl(db, ctx.router, uuid.UUID(brochure_id))

    return run(body)
