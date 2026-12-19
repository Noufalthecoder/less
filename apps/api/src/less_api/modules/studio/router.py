from __future__ import annotations

import uuid

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import Brochure as BrochureRow
from less_api.deps import DbDep, ServicesDep
from less_api.modules.studio import service
from less_api.schemas.contract import Brochure, Page, PagePatch, PublishResponse

router = APIRouter(prefix="/brochures", tags=["studio"])


class BrochureSummary(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    title: str
    status: str
    generation_status: str


@router.get("", response_model=list[BrochureSummary])
async def list_brochures(principal: PrincipalDep, db: DbDep) -> list[BrochureSummary]:
    rows = (
        await db.scalars(
            select(BrochureRow)
            .where(BrochureRow.organisation_id == principal.organisation_id)
            .order_by(BrochureRow.created_at.desc())
            .limit(200)
        )
    ).all()
    return [
        BrochureSummary(
            id=b.id,
            document_id=b.document_id,
            title=b.title,
            status=b.status,
            generation_status=b.generation_status,
        )
        for b in rows
    ]


@router.get("/{brochure_id}", response_model=Brochure)
async def get_brochure(brochure_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> Brochure:
    return await service.get_brochure(db, principal.organisation_id, brochure_id)


@router.patch("/{brochure_id}/pages/{page_id}", response_model=Page)
async def patch_page(
    brochure_id: uuid.UUID, page_id: uuid.UUID, body: PagePatch, principal: PrincipalDep, db: DbDep
) -> Page:
    return await service.patch_page(db, principal.organisation_id, brochure_id, page_id, body)


@router.post("/{brochure_id}/publish", response_model=PublishResponse)
async def publish_brochure(
    brochure_id: uuid.UUID, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> PublishResponse:
    token, version = await service.publish(
        db, principal.organisation_id, brochure_id, services.settings.share_link_ttl_days
    )
    return PublishResponse(share_token=token, version=version)
