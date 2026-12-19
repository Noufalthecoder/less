"""Document structure (outline/sections). Entity & claim extraction: see TODO in README."""

from __future__ import annotations

import uuid

from fastapi import APIRouter
from sqlalchemy import func, select

from less_api.auth import PrincipalDep
from less_api.db.models import DocumentSection, SourceChunk
from less_api.deps import DbDep
from less_api.errors import ConflictError
from less_api.modules.document_intelligence.schemas import OutlineOut, SectionOut
from less_api.modules.ingestion.service import get_document, latest_version

router = APIRouter(prefix="/documents", tags=["document-intelligence"])


@router.get("/{document_id}/outline", response_model=OutlineOut)
async def get_outline(document_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> OutlineOut:
    doc = await get_document(db, principal.organisation_id, document_id)
    version = await latest_version(db, doc.id)
    if version is None:
        raise ConflictError("Document has not been processed yet")
    counts = (
        select(SourceChunk.section_id, func.count().label("n"))
        .where(SourceChunk.document_version_id == version.id)
        .group_by(SourceChunk.section_id)
        .subquery()
    )
    rows = (
        await db.execute(
            select(DocumentSection, func.coalesce(counts.c.n, 0))
            .outerjoin(counts, counts.c.section_id == DocumentSection.id)
            .where(DocumentSection.document_version_id == version.id)
            .order_by(DocumentSection.ordinal)
        )
    ).all()
    return OutlineOut(
        document_id=doc.id,
        document_version_id=version.id,
        version=version.version,
        sections=[
            SectionOut(
                id=s.id,
                parent_id=s.parent_id,
                title=s.title,
                level=s.level,
                ordinal=s.ordinal,
                page_start=s.page_start,
                page_end=s.page_end,
                chunk_count=int(n),
            )
            for s, n in rows
        ],
    )
