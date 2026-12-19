"""Liveness (/healthz) and readiness (/readyz). Readiness fails only if the DB is down;
Ollama, ml-service and Valkey are reported but don't fail the probe."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text

from less_api import __version__
from less_api.deps import ServicesDep

router = APIRouter(tags=["health"])


@router.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok", "version": __version__}


async def _db_ok(services: ServicesDep) -> bool:
    try:
        async with services.engine.connect() as conn:
            await asyncio.wait_for(conn.execute(text("SELECT 1")), timeout=2.0)
        return True
    except Exception:
        return False


async def _redis_ok(services: ServicesDep) -> bool:
    if services.redis is None:
        return False
    try:
        return bool(await asyncio.wait_for(services.redis.ping(), timeout=1.5))
    except Exception:
        return False


@router.get("/readyz")
async def readyz(services: ServicesDep) -> JSONResponse:
    db, ollama, ml, redis = await asyncio.gather(
        _db_ok(services), services.router.ping(), services.ml.ping(), _redis_ok(services)
    )
    checks = {
        "database": "ok" if db else "down",
        "ollama": "ok" if ollama else "unreachable",
        "ml_service": "ok" if ml else "unreachable",
        "valkey": "ok" if redis else "unreachable",
    }
    ready = db
    return JSONResponse(
        {"status": "ready" if ready else "not_ready", "checks": checks},
        status_code=200 if ready else 503,
    )
