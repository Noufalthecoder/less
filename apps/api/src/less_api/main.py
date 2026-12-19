"""FastAPI application factory.

Mounted under /api/v1:
- MVP routers (unchanged contracts): /documents (upload/list/get), /chat, /rewrite, /voice/*.
  Upload now also runs the full ingestion job; /chat routes to the grounded reader chat when
  its session_id is a reader-session UUID and keeps the MVP behaviour otherwise.
- Full backend: document intelligence, Furrow friction, brochure generation per stakeholder,
  studio (versions, page patch, publish), public reader (share, sessions, events, feedback,
  grounded chat), analytics, jobs, evidence, stakeholders, rewrite proposals.

Plus /healthz (MVP shape) and /readyz (DB, Ollama, ml-service, Valkey). See BACKEND.md.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from less_api import __version__
from less_api.config import Settings, get_settings
from less_api.errors import AppError
from less_api.modules.analytics.router import router as analytics_router
from less_api.modules.conversation.router import router as reader_chat_router
from less_api.modules.document_intelligence.router import router as intelligence_router
from less_api.modules.evidence.router import router as evidence_router
from less_api.modules.furrow.rewrites import router as rewrites_router
from less_api.modules.furrow.router import router as furrow_router
from less_api.modules.generation.router import router as generation_router
from less_api.modules.ingestion.router import jobs_router
from less_api.modules.ingestion.router import router as ingestion_router
from less_api.modules.reader.router import router as reader_router
from less_api.modules.reader.router import share_router
from less_api.modules.stakeholders.router import router as stakeholders_router
from less_api.modules.studio.router import folder_router
from less_api.modules.studio.router import router as studio_router
from less_api.mvp.chat import router as chat_router
from less_api.mvp.documents import router as documents_router
from less_api.mvp.health import router as health_router
from less_api.mvp.rewrite import router as rewrite_router
from less_api.mvp.state import MvpState
from less_api.mvp.voice import router as voice_router
from less_api.services import Services


def build_api_router() -> APIRouter:
    api = APIRouter()
    # MVP surface first: these paths and payloads are what the web demo uses today.
    api.include_router(documents_router)
    api.include_router(chat_router)
    api.include_router(rewrite_router)
    api.include_router(voice_router)
    # Full backend (no path collides with the MVP routes above).
    api.include_router(ingestion_router)
    api.include_router(jobs_router)
    api.include_router(intelligence_router)
    api.include_router(furrow_router)
    api.include_router(generation_router)
    api.include_router(folder_router)
    api.include_router(studio_router)
    api.include_router(share_router)
    api.include_router(reader_router)
    api.include_router(reader_chat_router)
    api.include_router(analytics_router)
    api.include_router(stakeholders_router)
    api.include_router(evidence_router)
    api.include_router(rewrites_router)
    return api


def _install_app_error_handler(app: FastAPI) -> None:
    """Domain errors -> JSON with FastAPI's usual `detail` (what the web's ApiError reads)
    plus a structured `error` object. HTTPException/validation handlers stay the defaults, so
    MVP error bodies are unchanged."""

    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        err: dict[str, object] = {"code": exc.code, "message": exc.message}
        if exc.details is not None:
            err["details"] = exc.details
        return JSONResponse({"detail": exc.message, "error": err}, status_code=exc.status_code)


def create_app(
    settings: Settings | None = None,
    state: MvpState | None = None,
    services: Services | None = None,
) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        owned_state = state is None
        mvp = state or MvpState.build(settings)
        owned_services = services is None
        svc = services or Services.build(
            settings, engine=mvp.engine, session_factory=mvp.sessions, http=mvp.http
        )
        app.state.mvp = mvp
        app.state.services = svc
        await svc.start()
        try:
            yield
        finally:
            if owned_services:
                await svc.aclose()
            if owned_state:
                await mvp.aclose()

    app = FastAPI(
        title=settings.app_name,
        version=__version__,
        lifespan=lifespan,
        openapi_url=f"{settings.api_prefix}/openapi.json",
        docs_url=f"{settings.api_prefix}/docs",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    _install_app_error_handler(app)
    app.include_router(health_router)
    from less_api.health import router as readiness_router

    app.include_router(readiness_router, include_in_schema=True)
    app.include_router(build_api_router(), prefix=settings.api_prefix)
    return app


app = create_app()
