from __future__ import annotations

import uuid

from fastapi import APIRouter, status
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import DocumentSection, FrictionFinding
from less_api.deps import DbDep, ServicesDep
from less_api.errors import ConflictError
from less_api.modules.furrow.schemas import FrictionFindingOut
from less_api.modules.ingestion.service import get_document, latest_version

router = APIRouter(prefix="/documents", tags=["furrow"])


@router.post("/{document_id}/analyse", status_code=status.HTTP_202_ACCEPTED)
async def analyse_document(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> dict[str, str]:
    doc = await get_document(db, principal.organisation_id, document_id)
    version = await latest_version(db, doc.id)
    if version is None or doc.status != "ready":
        raise ConflictError("Document is not ready")
    job_id = await services.queue.enqueue("less.analyse_friction", str(version.id))
    return {"job_id": job_id}


@router.get("/{document_id}/friction", response_model=list[FrictionFindingOut])
async def list_friction(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep
) -> list[FrictionFindingOut]:
    doc = await get_document(db, principal.organisation_id, document_id)
    version = await latest_version(db, doc.id)
    if version is None:
        return []
    rows = (
        await db.execute(
            select(FrictionFinding, DocumentSection.title)
            .outerjoin(DocumentSection, DocumentSection.id == FrictionFinding.section_id)
            .where(FrictionFinding.document_version_id == version.id)
            .order_by(FrictionFinding.created_at)
        )
    ).all()
    return [
        FrictionFindingOut(
            id=f.id,
            section_id=f.section_id,
            section_title=title,
            chunk_id=f.chunk_id,
            category=f.category,
            severity=f.severity,
            explanation=f.explanation,
            treatment=f.treatment,
            detector=f.detector,
            details=f.details,
            created_at=f.created_at,
        )
        for f, title in rows
    ]
