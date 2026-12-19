"""Full-pipeline extras. Upload/list/get stay on the MVP router (same paths, same contract);
uploads there trigger the full ingestion job. Here: re-ingest and job status."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, status
from pydantic import BaseModel
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import DocumentVersion, Job
from less_api.deps import DbDep, ServicesDep
from less_api.errors import ConflictError, NotFoundError
from less_api.modules.ingestion import service

router = APIRouter(prefix="/documents", tags=["documents"])
jobs_router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobOut(BaseModel):
    id: uuid.UUID
    kind: str
    target_id: uuid.UUID | None
    status: str  # queued | running | succeeded | failed
    backend: str
    error: str | None
    result: dict[str, Any]
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


def _job_out(j: Job) -> JobOut:
    return JobOut(
        id=j.id,
        kind=j.kind,
        target_id=j.target_id,
        status=j.status,
        backend=j.backend,
        error=j.error,
        result=dict(j.result or {}),
        created_at=j.created_at,
        started_at=j.started_at,
        finished_at=j.finished_at,
    )


@router.post("/{document_id}/ingest", status_code=status.HTTP_202_ACCEPTED)
async def reingest_document(
    document_id: uuid.UUID, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> dict[str, str]:
    """Re-run extraction, chunking and embedding (creates a new document version)."""
    from less_api.pipelines import submit_ingest

    doc = await service.get_document(db, principal.organisation_id, document_id)
    if doc.status in ("uploaded", "processing"):
        raise ConflictError(f"Document is already {doc.status}")
    doc.status = "uploaded"
    await db.commit()
    job_id = await submit_ingest(services, doc.id, principal.organisation_id)
    return {"job_id": str(job_id)}


@router.get("/{document_id}/jobs", response_model=list[JobOut])
async def document_jobs(document_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> list[JobOut]:
    doc = await service.get_document(db, principal.organisation_id, document_id)
    version_ids = list(
        (
            await db.scalars(
                select(DocumentVersion.id).where(DocumentVersion.document_id == doc.id)
            )
        ).all()
    )
    rows = (
        await db.scalars(
            select(Job)
            .where(Job.target_id.in_([doc.id, *version_ids]))
            .order_by(Job.created_at.desc())
            .limit(50)
        )
    ).all()
    return [_job_out(j) for j in rows]


@jobs_router.get("/{job_id}", response_model=JobOut)
async def get_job(job_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> JobOut:
    job = await db.scalar(
        select(Job).where(Job.id == job_id, Job.organisation_id == principal.organisation_id)
    )
    if job is None:
        raise NotFoundError("Job not found")
    return _job_out(job)
