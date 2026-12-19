"""Document outline, intelligence (key facts, stakeholder requirements) and the analyse trigger."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from less_api.auth import PrincipalDep
from less_api.db.models import (
    DocumentAnalysis,
    DocumentSection,
    SourceChunk,
    StakeholderRequirement,
)
from less_api.deps import DbDep, ServicesDep
from less_api.errors import ConflictError
from less_api.modules.document_intelligence.schemas import (
    IntelligenceOut,
    KeyFact,
    OutlineOut,
    RequirementOut,
    RoleCoverage,
    SectionOut,
)
from less_api.modules.ingestion.service import get_document, latest_version
from less_api.modules.stakeholders.service import persona_by_id

router = APIRouter(prefix="/documents", tags=["document-intelligence"])


class AnalyseRequest(BaseModel):
    roles: list[str] | None = Field(default=None, max_length=10)


class JobAccepted(BaseModel):
    job_id: uuid.UUID
    document_version_id: uuid.UUID | None = None


async def _version_or_409(db: DbDep, org_id: uuid.UUID, document_id: uuid.UUID):  # type: ignore[no-untyped-def]
    doc = await get_document(db, org_id, document_id)
    version = await latest_version(db, doc.id)
    if version is None or doc.status != "ready":
        raise ConflictError(f"Document is {doc.status}; it must be ready first")
    return doc, version


async def _sections(db: DbDep, version_id: uuid.UUID) -> list[SectionOut]:
    counts = (
        select(SourceChunk.section_id, func.count().label("n"))
        .where(SourceChunk.document_version_id == version_id)
        .group_by(SourceChunk.section_id)
        .subquery()
    )
    rows = (
        await db.execute(
            select(DocumentSection, func.coalesce(counts.c.n, 0))
            .outerjoin(counts, counts.c.section_id == DocumentSection.id)
            .where(DocumentSection.document_version_id == version_id)
            .order_by(DocumentSection.ordinal)
        )
    ).all()
    return [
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
    ]


@router.get("/{document_id}/outline", response_model=OutlineOut)
async def get_outline(document_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> OutlineOut:
    doc, version = await _version_or_409(db, principal.organisation_id, document_id)
    return OutlineOut(
        document_id=doc.id,
        document_version_id=version.id,
        version=version.version,
        sections=await _sections(db, version.id),
    )


@router.post(
    "/{document_id}/analyse", response_model=JobAccepted, status_code=status.HTTP_202_ACCEPTED
)
async def analyse_document(
    document_id: uuid.UUID,
    principal: PrincipalDep,
    db: DbDep,
    services: ServicesDep,
    body: AnalyseRequest | None = None,
) -> JobAccepted:
    """(Re)run document intelligence + Furrow for the latest document version."""
    from less_api.pipelines import submit_analyse

    _doc, version = await _version_or_409(db, principal.organisation_id, document_id)
    roles = [r for r in (body.roles if body and body.roles else []) if persona_by_id(r)]
    await db.commit()
    job = await submit_analyse(services, version.id, principal.organisation_id, roles or None)
    return JobAccepted(job_id=job, document_version_id=version.id)


@router.get("/{document_id}/intelligence", response_model=IntelligenceOut)
async def get_intelligence(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep
) -> IntelligenceOut:
    doc, version = await _version_or_409(db, principal.organisation_id, document_id)
    analysis = await db.scalar(
        select(DocumentAnalysis).where(DocumentAnalysis.document_version_id == version.id)
    )
    reqs = (
        await db.scalars(
            select(StakeholderRequirement)
            .where(StakeholderRequirement.document_version_id == version.id)
            .order_by(StakeholderRequirement.role, StakeholderRequirement.ordinal)
        )
    ).all()
    by_role: dict[str, list[RequirementOut]] = {}
    for r in reqs:
        by_role.setdefault(r.role, []).append(
            RequirementOut(
                id=r.id,
                requirement=r.requirement,
                status=r.status,  # type: ignore[arg-type]
                evidence_chunk_ids=list(r.evidence_chunk_ids or []),
                note=r.note,
            )
        )
    coverage = []
    for role, items in by_role.items():
        persona = persona_by_id(role)
        addressed = sum(1 for i in items if i.status == "addressed")
        partial = sum(1 for i in items if i.status == "partial")
        coverage.append(
            RoleCoverage(
                role=role,
                name=persona.name if persona else role,
                addressed=addressed,
                partial=partial,
                gap=len(items) - addressed - partial,
                score=round((addressed + 0.5 * partial) / len(items), 2) if items else 0.0,
                requirements=items,
            )
        )
    return IntelligenceOut(
        document_id=doc.id,
        document_version_id=version.id,
        status=analysis.status if analysis else "not_started",
        stage=analysis.stage if analysis else None,
        error=analysis.error if analysis else None,
        doc_type=analysis.doc_type if analysis else None,
        summary=analysis.summary if analysis else None,
        summary_chunk_ids=list(analysis.summary_chunk_ids or []) if analysis else [],
        key_facts=[KeyFact.model_validate(f) for f in (analysis.key_facts or [])]
        if analysis
        else [],
        sections=await _sections(db, version.id),
        stakeholders=coverage,
    )
