"""GET /healthz: reports DB and Ollama reachability; never fails when they are down."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends
from sqlalchemy import text

from less_api.mvp.state import MvpState, get_state

router = APIRouter(tags=["health"])


async def db_ok(state: MvpState) -> bool:
    try:
        async with state.engine.connect() as conn:
            await asyncio.wait_for(conn.execute(text("SELECT 1")), timeout=2.0)
        return True
    except Exception:
        return False


async def ollama_ok(state: MvpState) -> bool:
    try:
        r = await state.http.get(f"{state.settings.ollama_base_url}/api/tags", timeout=1.5)
        return r.status_code == 200
    except Exception:
        return False


@router.get("/healthz")
async def healthz(state: MvpState = Depends(get_state)) -> dict[str, object]:
    db, ollama = await asyncio.gather(db_ok(state), ollama_ok(state))
    return {"status": "ok", "db": db, "ollama": ollama}
