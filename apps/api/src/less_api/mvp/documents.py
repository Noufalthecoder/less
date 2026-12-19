"""Documents: multipart upload, plain-text extraction (.txt/.md/.pdf), list and get.

Extracted text is kept in a sidecar file ``<upload_dir>/<id>.txt`` (no schema change)."""

from __future__ import annotations

import hashlib
import io
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from less_api.db.models import Document, Organisation
from less_api.mvp.state import MvpState, get_state

router = APIRouter(prefix="/documents", tags=["documents"])

API_ROOT = Path(__file__).resolve().parents[3]


class DocumentOut(BaseModel):
    id: uuid.UUID
    filename: str
    mime_type: str
    status: str
    page_count: int | None
    created_at: datetime


def upload_dir(state: MvpState) -> Path:
    p = Path(state.settings.upload_dir)
    if not p.is_absolute():
        p = API_ROOT / p
    p.mkdir(parents=True, exist_ok=True)
    return p


def _out(d: Document) -> DocumentOut:
    return DocumentOut(
        id=d.id,
        filename=d.filename,
        mime_type=d.mime_type,
        status=d.status,
        page_count=d.page_count,
        created_at=d.created_at,
    )


def extract_text(filename: str, data: bytes) -> tuple[str, int | None]:
    suffix = Path(filename).suffix.lower()
    if suffix in {".txt", ".md", ".markdown"}:
        return data.decode("utf-8", errors="replace"), 1
    if suffix == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        pages = [p.extract_text() or "" for p in reader.pages]
        return "\n\n".join(pages), len(pages)
    raise HTTPException(status_code=415, detail="Only .txt, .md and .pdf are supported in the MVP")


def read_document_text(state: MvpState, document_id: uuid.UUID) -> str | None:
    p = upload_dir(state) / f"{document_id}.txt"
    return p.read_text(encoding="utf-8") if p.exists() else None


async def _default_org(state: MvpState) -> uuid.UUID:
    org_id = state.settings.dev_org_id
    async with state.sessions() as s:
        await s.execute(
            insert(Organisation)
            .values(id=org_id, name="Default", slug="default")
            .on_conflict_do_nothing()
        )
        await s.commit()
    return org_id


@router.post("", status_code=201, response_model=DocumentOut)
async def upload_document(file: UploadFile, state: MvpState = Depends(get_state)) -> DocumentOut:
    filename = Path(file.filename or "upload.txt").name
    data = await file.read()
    if len(data) > state.settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large")
    try:
        text, page_count = extract_text(filename, data)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not read file: {exc}") from exc

    org_id = await _default_org(state)
    doc_id = uuid.uuid4()
    folder = upload_dir(state)
    stored = folder / f"{doc_id}{Path(filename).suffix.lower()}"
    stored.write_bytes(data)
    (folder / f"{doc_id}.txt").write_text(text, encoding="utf-8")

    doc = Document(
        id=doc_id,
        organisation_id=org_id,
        filename=filename,
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(data),
        sha256=hashlib.sha256(data).hexdigest(),
        storage_key=stored.name,
        status="ready",
        page_count=page_count,
    )
    async with state.sessions() as s:
        s.add(doc)
        await s.commit()
        await s.refresh(doc)
    return _out(doc)


@router.get("", response_model=list[DocumentOut])
async def list_documents(state: MvpState = Depends(get_state)) -> list[DocumentOut]:
    async with state.sessions() as s:
        rows = (await s.scalars(select(Document).order_by(Document.created_at.desc()))).all()
    return [_out(d) for d in rows]


@router.get("/{document_id}", response_model=DocumentOut)
async def get_document(document_id: uuid.UUID, state: MvpState = Depends(get_state)) -> DocumentOut:
    async with state.sessions() as s:
        doc = await s.get(Document, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return _out(doc)
