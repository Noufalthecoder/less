"""Source provenance: resolve a chunk id (as used in block.source_chunk_ids / citations)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter
from pydantic import BaseModel

from less_api.auth import PrincipalDep
from less_api.deps import DbDep
from less_api.errors import NotFoundError
from less_api.retrieval.hybrid import load_chunks

router = APIRouter(prefix="/evidence", tags=["evidence"])


class ChunkOut(BaseModel):
    id: str
    document_id: str
    page_number: int | None
    section: str | None
    text: str


@router.get("/chunks/{chunk_id}", response_model=ChunkOut)
async def get_chunk(chunk_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> ChunkOut:
    chunks = await load_chunks(db, principal.organisation_id, [str(chunk_id)])
    if not chunks:
        raise NotFoundError("Chunk not found")
    c = chunks[0]
    return ChunkOut(
        id=c.id,
        document_id=c.document_id,
        page_number=c.page_number,
        section=c.section,
        text=c.text,
    )
