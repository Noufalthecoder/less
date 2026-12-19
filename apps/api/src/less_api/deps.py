"""FastAPI dependencies."""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.errors import RateLimitedError
from less_api.services import Services


def get_services(request: Request) -> Services:
    services: Services = request.app.state.services
    return services


ServicesDep = Annotated[Services, Depends(get_services)]


async def get_db(services: ServicesDep) -> AsyncIterator[AsyncSession]:
    async with services.session_factory() as session:
        try:
            yield session
            await session.commit()
        except BaseException:
            await session.rollback()
            raise


DbDep = Annotated[AsyncSession, Depends(get_db)]


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def rate_limit_public(request: Request, services: ServicesDep) -> None:
    """Per-IP bucket on every public endpoint; per-share-token buckets are applied in handlers."""
    if not await services.rate_limiter.allow(f"ip:{client_ip(request)}"):
        raise RateLimitedError("Too many requests")


async def enforce_token_limit(services: Services, scope: str) -> None:
    if not await services.rate_limiter.allow(f"scope:{scope}"):
        raise RateLimitedError("Too many requests for this link")


PublicRateLimit = Depends(rate_limit_public)
