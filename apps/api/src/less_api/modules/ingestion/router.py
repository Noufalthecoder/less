from __future__ import annotations

import uuid

from fastapi import APIRouter, File, UploadFile, status

from less_api.auth import PrincipalDep
from less_api.deps import DbDep, ServicesDep
from less_api.logging import get_logger
from less_api.modules.ingestion import service
from less_api.schemas.contract import Document

log = get_logger(__name__)
router = APIRouter(prefix="/documents", tags=["documents"])


@router.post("", response_model=Document, status_code=status.HTTP_201_CREATED)
async def upload_document(
    principal: PrincipalDep, db: DbDep, services: ServicesDep, file: UploadFile = File(...)
) -> Document:
    max_bytes = services.settings.max_upload_mb * 1024 * 1024
    data = await file.read(max_bytes + 1)
    doc = await service.create_document(
        db,
        services.storage,
        org_id=principal.organisation_id,
        user_id=principal.user_id,
        filename=file.filename or "document",
        declared_mime=file.content_type,
        data=data,
        max_bytes=max_bytes,
    )
    await db.commit()
    try:
        await services.queue.enqueue("less.ingest_document", str(doc.id))
    except Exception:
        # The upload itself succeeded; ingestion can be retried via POST /documents/{id}/ingest.
        log.warning("ingest_enqueue_failed", document_id=str(doc.id))
    return service.to_contract(doc)


@router.get("", response_model=list[Document])
async def list_documents(principal: PrincipalDep, db: DbDep) -> list[Document]:
    docs = await service.list_documents(db, principal.organisation_id)
    return [service.to_contract(d) for d in docs]


@router.get("/{document_id}", response_model=Document)
async def get_document(document_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> Document:
    return service.to_contract(
        await service.get_document(db, principal.organisation_id, document_id)
    )


@router.post("/{document_id}/ingest", status_code=status.HTTP_202_ACCEPTED)
async def reingest_document(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> dict[str, str]:
    doc = await service.get_document(db, principal.organisation_id, document_id)
    job_id = await services.queue.enqueue("less.ingest_document", str(doc.id))
    return {"job_id": job_id}
