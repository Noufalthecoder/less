from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class FrictionFindingOut(BaseModel):
    id: uuid.UUID
    section_id: uuid.UUID | None
    section_title: str | None
    chunk_id: uuid.UUID | None
    category: str
    severity: str
    explanation: str
    treatment: str | None
    detector: str
    details: dict[str, Any]
    created_at: datetime


class RewriteCreate(BaseModel):
    brochure_id: uuid.UUID
    page_id: uuid.UUID
    block_id: str = Field(min_length=1, max_length=64)
    instruction: str | None = Field(default=None, max_length=500)
    protected_terms: list[str] = Field(default_factory=list, max_length=50)


class RewriteOut(BaseModel):
    id: uuid.UUID
    brochure_id: uuid.UUID
    page_id: uuid.UUID
    block_id: str
    original_text: str
    proposed_text: str
    status: str
    validation: dict[str, Any]
