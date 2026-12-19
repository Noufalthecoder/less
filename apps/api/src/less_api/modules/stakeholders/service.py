"""Stakeholder personas and reader priorities (blueprint §5.2, §9.2).

Defaults are used until an author defines custom personas in brochure.settings.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class Persona(BaseModel):
    id: str
    name: str
    needs: list[str]


DEFAULT_PERSONAS: list[Persona] = [
    Persona(
        id="executive",
        name="CEO / Executive",
        needs=["ROI", "business impact", "investment", "risk", "strategic fit"],
    ),
    Persona(
        id="product",
        name="Product Manager",
        needs=["customer value", "roadmap fit", "adoption", "success metrics"],
    ),
    Persona(
        id="developer",
        name="Developer / Technical Lead",
        needs=["architecture", "APIs", "integrations", "security", "effort"],
    ),
    Persona(
        id="procurement",
        name="Procurement / Legal",
        needs=["pricing", "contract terms", "compliance", "liabilities"],
    ),
    Persona(
        id="operations",
        name="Operations",
        needs=["implementation", "support", "maintenance", "operational impact"],
    ),
]

DEFAULT_PRIORITIES: list[str] = [
    "ROI",
    "Cost",
    "Security",
    "Customer value",
    "Technical feasibility",
    "Implementation time",
]


def persona_by_id(role: str | None) -> Persona | None:
    return next((p for p in DEFAULT_PERSONAS if p.id == role), None)


def persona_ids() -> list[str]:
    return [p.id for p in DEFAULT_PERSONAS]


def roles_for(settings: dict[str, Any]) -> list[str]:
    roles = settings.get("roles")
    if isinstance(roles, list) and all(isinstance(r, str) for r in roles) and roles:
        return list(roles)
    return [p.name for p in DEFAULT_PERSONAS] + ["Other"]


def priorities_for(settings: dict[str, Any]) -> list[str]:
    prios = settings.get("priorities")
    if isinstance(prios, list) and all(isinstance(p, str) for p in prios) and prios:
        return list(prios)
    return list(DEFAULT_PRIORITIES)
