from __future__ import annotations

import uuid
from collections import Counter

from fastapi import APIRouter, Query
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import DocumentSection, FrictionFinding, SourceChunk
from less_api.deps import DbDep
from less_api.modules.furrow.schemas import FrictionFindingOut, FrictionReport
from less_api.modules.ingestion.service import get_document, latest_version

router = APIRouter(prefix="/documents", tags=["furrow"])


@router.get("/{document_id}/friction", response_model=FrictionReport)
async def list_friction(
    document_id: uuid.UUID,
    principal: PrincipalDep,
    db: DbDep,
    role: str | None = Query(default=None, max_length=64),
    min_severity: int = Query(default=1, ge=1, le=3),
) -> FrictionReport:
    """Source-level friction findings (latest document version), most severe first."""
    doc = await get_document(db, principal.organisation_id, document_id)
    version = await latest_version(db, doc.id)
    if version is None:
        return FrictionReport(document_id=doc.id, document_version_id=None, total=0, findings=[])
    rows = (
        await db.execute(
            select(FrictionFinding, DocumentSection.title, SourceChunk.page_number)
            .outerjoin(DocumentSection, DocumentSection.id == FrictionFinding.section_id)
            .outerjoin(SourceChunk, SourceChunk.id == FrictionFinding.chunk_id)
            .where(
                FrictionFinding.document_version_id == version.id,
                FrictionFinding.severity >= min_severity,
            )
            .order_by(FrictionFinding.severity.desc(), SourceChunk.page_number, FrictionFinding.id)
        )
    ).all()
    findings = [
        FrictionFindingOut(
            id=f.id,
            section_id=f.section_id,
            section_title=title,
            chunk_id=f.chunk_id,
            page_number=page,
            category=f.category,
            severity=f.severity,
            excerpt=f.excerpt,
            explanation=f.explanation,
            treatment=f.treatment,
            affected_roles=list(f.affected_roles or []),
            detector=f.detector,
            details=f.details,
            created_at=f.created_at,
        )
        for f, title, page in rows
        if role is None or role in (f.affected_roles or [])
    ]
    return FrictionReport(
        document_id=doc.id,
        document_version_id=version.id,
        total=len(findings),
        by_category=dict(Counter(f.category for f in findings)),
        by_severity={str(k): v for k, v in Counter(f.severity for f in findings).items()},
        by_page={str(k): v for k, v in Counter(f.page_number for f in findings).items()},
        findings=findings,
    )
