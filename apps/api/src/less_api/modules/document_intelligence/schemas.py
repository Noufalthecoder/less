from __future__ import annotations

import uuid

from pydantic import BaseModel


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
