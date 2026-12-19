from __future__ import annotations

import uuid
from pathlib import PurePath

from fastapi import APIRouter, status
from pydantic import BaseModel, Field
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import Brochure, BrochureVersion
from less_api.deps import DbDep, ServicesDep
from less_api.errors import AppError, ConflictError
from less_api.modules.ingestion.service import get_document, latest_version
from less_api.modules.stakeholders.service import persona_by_id
from less_api.schemas.contract import GenerateResponse

router = APIRouter(prefix="/documents", tags=["generation"])


class GenerateRequest(BaseModel):
    """All optional: an empty body generates one general brochure (the original contract)."""

    roles: list[str] = Field(default_factory=list, max_length=5)
    keywords: list[str] = Field(default_factory=list, max_length=12)
    max_pages: int | None = Field(default=None, ge=1, le=8)
    title: str | None = Field(default=None, max_length=300)


class GeneratedBrochureRef(BaseModel):
    brochure_id: uuid.UUID
    job_id: str
    role: str | None
    title: str


class GenerateResponseFull(GenerateResponse):
    # Additive: one brochure per requested stakeholder. job_id/brochure_id = the first one.
    brochures: list[GeneratedBrochureRef] = Field(default_factory=list)


@router.post(
    "/{document_id}/generate",
    response_model=GenerateResponseFull,
    status_code=status.HTTP_202_ACCEPTED,
)
async def generate(
    document_id: uuid.UUID,
    principal: PrincipalDep,
    db: DbDep,
    services: ServicesDep,
    body: GenerateRequest | None = None,
) -> GenerateResponseFull:
    from less_api.pipelines import submit_generate

    body = body or GenerateRequest()
    unknown = [r for r in body.roles if persona_by_id(r) is None]
    if unknown:
        raise AppError(f"Unknown stakeholder role(s): {', '.join(unknown)}")
    doc = await get_document(db, principal.organisation_id, document_id)
    version = await latest_version(db, doc.id)
    if doc.status != "ready" or version is None:
        raise ConflictError(f"Document is {doc.status}; it must be ready before generation")

    stem = PurePath(doc.filename).stem[:200] or "Brochure"
    roles: list[str | None] = list(dict.fromkeys(body.roles)) or [None]
    keywords = [k.strip()[:60] for k in body.keywords if k.strip()]
    created: list[Brochure] = []
    for role in roles:
        persona = persona_by_id(role)
        title = (body.title or stem) + (f" for {persona.name}" if persona else "")
        # One brochure per (document, role): regenerating refreshes its draft, so earlier
        # published versions stay immutable and the version history continues.
        brochure = await db.scalar(
            select(Brochure).where(
                Brochure.organisation_id == principal.organisation_id,
                Brochure.document_id == doc.id,
                Brochure.role.is_(None) if role is None else Brochure.role == role,
            )
        )
        settings = {"keywords": keywords, "max_pages": body.max_pages}
        if brochure is None:
            brochure = Brochure(
                organisation_id=principal.organisation_id,
                document_id=doc.id,
                created_by=principal.user_id,
                title=title[:300],
                role=role,
                status="draft",
                generation_status="pending",
                settings=settings,
            )
            db.add(brochure)
            await db.flush()
            db.add(
                BrochureVersion(
                    organisation_id=principal.organisation_id,
                    brochure_id=brochure.id,
                    document_version_id=version.id,
                    version=1,
                    status="draft",
                )
            )
        else:
            if brochure.generation_status in ("pending", "running"):
                raise ConflictError(f"Brochure {brochure.id} is already being generated")
            brochure.settings = {**(brochure.settings or {}), **settings}
            brochure.generation_status = "pending"
            brochure.generation_error = None
            draft = await db.scalar(
                select(BrochureVersion).where(
                    BrochureVersion.brochure_id == brochure.id, BrochureVersion.status == "draft"
                )
            )
            if draft is not None:
                draft.document_version_id = version.id
        created.append(brochure)
    await db.commit()

    refs: list[GeneratedBrochureRef] = []
    for b in created:
        job = await submit_generate(services, b.id, principal.organisation_id)
        refs.append(
            GeneratedBrochureRef(brochure_id=b.id, job_id=str(job), role=b.role, title=b.title)
        )
    return GenerateResponseFull(
        job_id=refs[0].job_id, brochure_id=refs[0].brochure_id, brochures=refs
    )
