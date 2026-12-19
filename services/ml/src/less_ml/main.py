"""FastAPI app for the LESS. native ML service (port 8100)."""

from __future__ import annotations

import os

# Must be set before torch is imported anywhere: lets ops missing on MPS fall back to CPU.
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import logging  # noqa: E402
from collections.abc import AsyncIterator, Iterable  # noqa: E402
from contextlib import asynccontextmanager  # noqa: E402

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402

from less_ml import __version__  # noqa: E402
from less_ml.backends import build_providers  # noqa: E402
from less_ml.config import Settings, get_settings  # noqa: E402
from less_ml.deps import AppState  # noqa: E402
from less_ml.errors import ServiceError  # noqa: E402
from less_ml.logs import configure_logging  # noqa: E402
from less_ml.middleware import BodySizeLimitMiddleware, RequestLogMiddleware  # noqa: E402
from less_ml.registry import Limiter, ModelProvider, ModelRegistry  # noqa: E402
from less_ml.routers import health, parse, rerank, voice  # noqa: E402

log = logging.getLogger("less_ml")


def create_app(
    settings: Settings | None = None,
    providers: Iterable[ModelProvider] | None = None,
    *,
    configure_logs: bool = True,
) -> FastAPI:
    settings = settings or get_settings()
    if configure_logs:
        configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        registry = ModelRegistry(
            providers if providers is not None else build_providers(settings),
            idle_ttl=settings.idle_ttl_seconds,
            max_loaded=settings.max_loaded,
            sweep_interval=settings.sweep_interval_seconds,
            worker_threads=settings.worker_threads,
        )
        q = settings.queue_timeout_seconds
        app.state.ml = AppState(
            settings=settings,
            registry=registry,
            limiters={
                "parse": Limiter("parse", settings.parse_concurrency, q),
                "rerank": Limiter("rerank", settings.rerank_concurrency, q),
                "stt": Limiter("stt", settings.stt_concurrency, q),
                "tts": Limiter("tts", settings.tts_concurrency, q),
            },
        )
        registry.start()
        log.info("startup", extra={"extras": registry.extras(), "version": __version__})
        try:
            yield
        finally:
            await registry.stop()
            log.info("shutdown")

    app = FastAPI(title="LESS. ML service", version=__version__, lifespan=lifespan)

    @app.exception_handler(ServiceError)
    async def _service_error(_: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code, headers=exc.headers)

    for module in (health, parse, rerank, voice):
        app.include_router(module.router)

    max_body = max(settings.parse_max_bytes, settings.audio_max_bytes) + 1024 * 1024
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=max_body)
    app.add_middleware(RequestLogMiddleware)
    return app


app = create_app()
