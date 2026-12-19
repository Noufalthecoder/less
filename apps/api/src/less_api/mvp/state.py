"""Shared MVP state: DB engine/session factory and an httpx client for Ollama."""

from __future__ import annotations

from dataclasses import dataclass

import httpx
from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from less_api.config import Settings
from less_api.db.session import create_engine, create_session_factory


@dataclass
class MvpState:
    settings: Settings
    engine: AsyncEngine
    sessions: async_sessionmaker[AsyncSession]
    http: httpx.AsyncClient

    @classmethod
    def build(cls, settings: Settings) -> MvpState:
        engine = create_engine(settings)
        return cls(
            settings=settings,
            engine=engine,
            sessions=create_session_factory(engine),
            http=httpx.AsyncClient(
                timeout=httpx.Timeout(
                    settings.llm_timeout_s, connect=settings.llm_connect_timeout_s
                )
            ),
        )

    async def aclose(self) -> None:
        await self.http.aclose()
        await self.engine.dispose()


def get_state(request: Request) -> MvpState:
    state: MvpState = request.app.state.mvp
    return state
