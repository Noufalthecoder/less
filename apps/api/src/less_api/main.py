"""FastAPI application factory (MVP surface).

Only the MVP routers are mounted: /healthz, /api/v1/documents, /api/v1/chat, /api/v1/rewrite.

Paused for MVP: the modules under less_api/modules/* (reader, studio, furrow, generation,
evidence, stakeholders, analytics, document_intelligence, the full ingestion pipeline,
conversation, voice), less_api/health.py (/readyz) and the Services container remain on disk
but are intentionally NOT imported or mounted. Re-enable them here once they are finished.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from less_api import __version__
from less_api.config import Settings, get_settings
from less_api.mvp.chat import router as chat_router
from less_api.mvp.documents import router as documents_router
from less_api.mvp.health import router as health_router
from less_api.mvp.rewrite import router as rewrite_router
from less_api.mvp.state import MvpState
from less_api.mvp.voice import router as voice_router


def build_api_router() -> APIRouter:
    api = APIRouter()
    api.include_router(documents_router)
    api.include_router(chat_router)
    api.include_router(rewrite_router)
    api.include_router(voice_router)
    return api


def create_app(settings: Settings | None = None, state: MvpState | None = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        owned = state is None
        app.state.mvp = state or MvpState.build(settings)
        try:
            yield
        finally:
            if owned:
                await app.state.mvp.aclose()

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
    app.include_router(health_router)
    app.include_router(build_api_router(), prefix=settings.api_prefix)
    return app


app = create_app()
