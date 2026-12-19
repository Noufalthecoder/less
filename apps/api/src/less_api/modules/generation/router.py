from __future__ import annotations

import uuid
from pathlib import PurePath

from fastapi import APIRouter, status

from less_api.auth import PrincipalDep
from less_api.db.models import Brochure, BrochureVersion
from less_api.deps import DbDep, ServicesDep
from less_api.errors import ConflictError, ServiceUnavailableError
from less_api.modules.ingestion.service import get_document, latest_version
from less_api.schemas.contract import GenerateResponse

router = APIRouter(prefix="/documents", tags=["generation"])


@router.post(
    "/{document_id}/generate", response_model=GenerateResponse, status_code=status.HTTP_202_ACCEPTED
)
async def generate(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> GenerateResponse:
    doc = await get_document(db, principal.organisation_id, document_id)
    version = await latest_version(db, doc.id)
    if doc.status != "ready" or version is None:
        raise ConflictError(f"Document is {doc.status}; it must be ready before generation")
    brochure = Brochure(
        organisation_id=principal.organisation_id,
        document_id=doc.id,
        created_by=principal.user_id,
        title=PurePath(doc.filename).stem[:300] or "Brochure",
        status="draft",
        generation_status="pending",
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
    await db.commit()
    try:
        job_id = await services.queue.enqueue("less.generate_brochure", str(brochure.id))
    except ServiceUnavailableError:
        brochure.generation_status = "failed"
        await db.commit()
        raise
    return GenerateResponse(job_id=job_id, brochure_id=brochure.id)
