from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel, Field


class SectionOut(BaseModel):
    id: uuid.UUID
    parent_id: uuid.UUID | None
    title: str
    level: int
    ordinal: int
    page_start: int | None
    page_end: int | None
    chunk_count: int


class OutlineOut(BaseModel):
    document_id: uuid.UUID
    document_version_id: uuid.UUID
    version: int
    sections: list[SectionOut]


class KeyFact(BaseModel):
    text: str
    kind: str
    source_chunk_ids: list[str] = Field(default_factory=list)


class RequirementOut(BaseModel):
    id: uuid.UUID
    requirement: str
    status: Literal["addressed", "partial", "gap"]
    evidence_chunk_ids: list[str]
    note: str | None


class RoleCoverage(BaseModel):
    role: str
    name: str
    addressed: int
    partial: int
    gap: int
    score: float  # (addressed + 0.5 * partial) / needs
    requirements: list[RequirementOut]


class IntelligenceOut(BaseModel):
    document_id: uuid.UUID
    document_version_id: uuid.UUID
    status: str  # not_started | pending | running | ready | failed
    stage: str | None
    error: str | None
    doc_type: str | None
    summary: str | None
    summary_chunk_ids: list[str]
    key_facts: list[KeyFact]
    sections: list[SectionOut]
    stakeholders: list[RoleCoverage]
