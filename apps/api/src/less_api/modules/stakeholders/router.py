from __future__ import annotations

from fastapi import APIRouter

from less_api.auth import PrincipalDep
from less_api.modules.stakeholders.service import DEFAULT_PERSONAS, DEFAULT_PRIORITIES, Persona

router = APIRouter(prefix="/stakeholders", tags=["stakeholders"])


@router.get("/personas", response_model=list[Persona])
async def list_personas(principal: PrincipalDep) -> list[Persona]:
    return DEFAULT_PERSONAS


@router.get("/priorities", response_model=list[str])
async def list_priorities(principal: PrincipalDep) -> list[str]:
    return DEFAULT_PRIORITIES
