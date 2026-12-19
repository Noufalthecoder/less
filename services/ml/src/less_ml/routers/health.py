from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from less_ml.deps import AppState, get_state
from less_ml.device import resolve_device
from less_ml.schemas import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health")
def health(state: Annotated[AppState, Depends(get_state)]) -> HealthResponse:
    return HealthResponse(
        status="ok",
        models=state.registry.status(),
        device=resolve_device(state.settings.device),
        extras=state.registry.extras(),
    )
