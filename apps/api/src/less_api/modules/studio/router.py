from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import Brochure as BrochureRow
from less_api.db.models import Document
from less_api.deps import DbDep, ServicesDep
from less_api.modules.ingestion.service import get_document
from less_api.modules.studio import service
from less_api.schemas.contract import Brochure, Page, PagePatch, PublishResponse

router = APIRouter(prefix="/brochures", tags=["studio"])
folder_router = APIRouter(prefix="/documents", tags=["studio"])


class VersionOut(BaseModel):
    id: uuid.UUID
    version: int
    status: str  # draft | published
    published_at: datetime | None
    created_at: datetime
    share_token: str | None


class BrochureSummary(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    title: str
    role: str | None = None
    keywords: list[str] = Field(default_factory=list)
    status: str
    generation_status: str
    generation_error: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    versions: list[VersionOut] = Field(default_factory=list)


class DocumentFolder(BaseModel):
    document_id: uuid.UUID
    filename: str
    status: str
    brochures: list[BrochureSummary]


class PageOut(Page):
    # Additive: validator warnings on the edited blocks (numbers not in source, etc.).
    checks: list[dict[str, Any]] = Field(default_factory=list)


class PublishOut(PublishResponse):
    share_url: str  # additive


async def _summary(db: DbDep, b: BrochureRow, with_versions: bool) -> BrochureSummary:
    return BrochureSummary(
        id=b.id,
        document_id=b.document_id,
        title=b.title,
        role=b.role,
        keywords=[str(k) for k in (b.settings or {}).get("keywords", [])],
        status=b.status,
        generation_status=b.generation_status,
        generation_error=b.generation_error,
        created_at=b.created_at,
        updated_at=b.updated_at,
        versions=[VersionOut(**v) for v in await service.list_versions(db, b.id)]
        if with_versions
        else [],
    )


@router.get("", response_model=list[BrochureSummary])
async def list_brochures(
    principal: PrincipalDep,
    db: DbDep,
    document_id: uuid.UUID | None = None,
    include_versions: bool = False,
) -> list[BrochureSummary]:
    stmt = select(BrochureRow).where(BrochureRow.organisation_id == principal.organisation_id)
    if document_id is not None:
        stmt = stmt.where(BrochureRow.document_id == document_id)
    rows = (await db.scalars(stmt.order_by(BrochureRow.created_at.desc()).limit(200))).all()
    return [await _summary(db, b, include_versions) for b in rows]


@folder_router.get("/{document_id}/brochures", response_model=DocumentFolder)
async def document_folder(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep
) -> DocumentFolder:
    """Folder view: every brochure generated from this document, with its versions."""
    doc: Document = await get_document(db, principal.organisation_id, document_id)
    rows = (
        await db.scalars(
            select(BrochureRow)
            .where(
                BrochureRow.organisation_id == principal.organisation_id,
                BrochureRow.document_id == doc.id,
            )
            .order_by(BrochureRow.created_at)
        )
    ).all()
    return DocumentFolder(
        document_id=doc.id,
        filename=doc.filename,
        status=doc.status,
        brochures=[await _summary(db, b, True) for b in rows],
    )


@router.get("/{brochure_id}", response_model=Brochure)
async def get_brochure(
    brochure_id: uuid.UUID,
    principal: PrincipalDep,
    db: DbDep,
    version: int | None = Query(default=None, ge=1, description="A published version number"),
) -> Brochure:
    return await service.get_brochure(db, principal.organisation_id, brochure_id, version)


@router.get("/{brochure_id}/versions", response_model=list[VersionOut])
async def list_versions(
    brochure_id: uuid.UUID, principal: PrincipalDep, db: DbDep
) -> list[VersionOut]:
    b = await service.get_brochure_row(db, principal.organisation_id, brochure_id)
    return [VersionOut(**v) for v in await service.list_versions(db, b.id)]


@router.patch("/{brochure_id}/pages/{page_id}", response_model=PageOut)
async def patch_page(
    brochure_id: uuid.UUID, page_id: uuid.UUID, body: PagePatch, principal: PrincipalDep, db: DbDep
) -> PageOut:
    page = await service.patch_page(db, principal.organisation_id, brochure_id, page_id, body)
    checks = await service.check_blocks(db, principal.organisation_id, page.blocks)
    return PageOut(**page.model_dump(), checks=checks)


@router.post("/{brochure_id}/publish", response_model=PublishOut)
async def publish_brochure(
    brochure_id: uuid.UUID, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> PublishOut:
    token, version = await service.publish(
        db, principal.organisation_id, brochure_id, services.settings.share_link_ttl_days
    )
    base = services.settings.public_base_url.rstrip("/")
    return PublishOut(share_token=token, version=version, share_url=f"{base}/b/{token}")
