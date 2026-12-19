"""Document upload / listing and the ingest pipeline (run by the Celery worker)."""

from __future__ import annotations

import hashlib
import mimetypes
import uuid
from pathlib import PurePath

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.clients.ml import MLServiceClient
from less_api.db.models import Document, DocumentSection, DocumentVersion, SourceChunk
from less_api.errors import AppError, NotFoundError
from less_api.llm import ModelRouter, Task
from less_api.logging import get_logger
from less_api.modules.ingestion.extract import UnsupportedDocumentError, parse_document
from less_api.modules.ingestion.pipeline import build_structure, estimate_tokens
from less_api.schemas.contract import Document as DocumentOut
from less_api.storage import Storage

log = get_logger(__name__)

ALLOWED_MIME_TYPES: dict[str, str] = {
    "application/pdf": ".pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "text/plain": ".txt",
    "text/markdown": ".md",
}


class UnsupportedMediaError(AppError):
    status_code = 415
    code = "unsupported_media_type"


class PayloadTooLargeError(AppError):
    status_code = 413
    code = "payload_too_large"


def resolve_mime(filename: str, declared: str | None) -> str:
    declared = (declared or "").split(";")[0].strip().lower()
    if declared in ALLOWED_MIME_TYPES:
        return declared
    suffix = PurePath(filename).suffix.lower()
    if suffix == ".md":
        return "text/markdown"
    guessed = mimetypes.guess_type(filename)[0]
    if guessed in ALLOWED_MIME_TYPES:
        return guessed
    for mime, ext in ALLOWED_MIME_TYPES.items():
        if ext == suffix:
            return mime
    raise UnsupportedMediaError(f"Unsupported file type: {declared or suffix or 'unknown'}")


def to_contract(doc: Document) -> DocumentOut:
    return DocumentOut(
        id=doc.id,
        filename=doc.filename,
        mime_type=doc.mime_type,
        status=doc.status,
        page_count=doc.page_count,
        created_at=doc.created_at,
    )


async def create_document(
    db: AsyncSession,
    storage: Storage,
    *,
    org_id: uuid.UUID,
    user_id: uuid.UUID | None,
    filename: str,
    declared_mime: str | None,
    data: bytes,
    max_bytes: int,
) -> Document:
    if not data:
        raise AppError("Empty file")
    if len(data) > max_bytes:
        raise PayloadTooLargeError(f"File exceeds {max_bytes // (1024 * 1024)} MB")
    mime = resolve_mime(filename, declared_mime)
    safe_name = PurePath(filename).name[:255] or "document"
    doc_id = uuid.uuid4()
    key = f"{org_id}/documents/{doc_id}/source{ALLOWED_MIME_TYPES[mime]}"
    await storage.put(key, data, mime)
    doc = Document(
        id=doc_id,
        organisation_id=org_id,
        created_by=user_id,
        filename=safe_name,
        mime_type=mime,
        size_bytes=len(data),
        sha256=hashlib.sha256(data).hexdigest(),
        storage_key=key,
        status="uploaded",
    )
    db.add(doc)
    await db.flush()
    await db.refresh(doc)
    return doc


async def list_documents(db: AsyncSession, org_id: uuid.UUID, limit: int = 100) -> list[Document]:
    stmt = (
        select(Document)
        .where(Document.organisation_id == org_id)
        .order_by(Document.created_at.desc())
        .limit(limit)
    )
    return list((await db.scalars(stmt)).all())


async def get_document(db: AsyncSession, org_id: uuid.UUID, doc_id: uuid.UUID) -> Document:
    doc = await db.scalar(
        select(Document).where(Document.id == doc_id, Document.organisation_id == org_id)
    )
    if doc is None:
        raise NotFoundError("Document not found")
    return doc


async def latest_version(db: AsyncSession, document_id: uuid.UUID) -> DocumentVersion | None:
    return await db.scalar(
        select(DocumentVersion)
        .where(DocumentVersion.document_id == document_id)
        .order_by(DocumentVersion.version.desc())
        .limit(1)
    )


async def ingest_document(
    db: AsyncSession,
    *,
    document_id: uuid.UUID,
    storage: Storage,
    ml: MLServiceClient,
    router: ModelRouter,
) -> uuid.UUID:
    """parse (local extractor; ml-service only for types it can't read) -> sections -> chunks
    -> bge-m3 embeddings -> store. Status: processing -> ready | failed.

    Returns the new document_version id.
    """
    doc = await db.get(Document, document_id)
    if doc is None:
        raise NotFoundError("Document not found")
    await db.execute(
        update(Document).where(Document.id == doc.id).values(status="processing", error=None)
    )
    await db.commit()
    try:
        data = await storage.get(doc.storage_key)
        try:
            parsed = parse_document(doc.filename, data)
        except UnsupportedDocumentError:
            parsed = await ml.parse(doc.filename, data, doc.mime_type)
        if not any(b.text.strip() or b.table for p in parsed.pages for b in p.blocks):
            raise AppError("No extractable text (scanned PDF? OCR is not available locally)")
        title = str(parsed.metadata.get("title") or PurePath(doc.filename).stem)
        structured = build_structure(parsed, default_title=title)

        next_version = (
            await db.scalar(
                select(func.coalesce(func.max(DocumentVersion.version), 0)).where(
                    DocumentVersion.document_id == doc.id
                )
            )
            or 0
        ) + 1
        version = DocumentVersion(
            organisation_id=doc.organisation_id,
            document_id=doc.id,
            version=next_version,
            storage_key=doc.storage_key,
            sha256=doc.sha256,
            meta={**parsed.metadata, "page_count": structured.page_count},
        )
        db.add(version)
        await db.flush()

        section_ids: dict[int, uuid.UUID] = {}
        for s in structured.sections:
            sid = uuid.uuid4()
            section_ids[s.index] = sid
            db.add(
                DocumentSection(
                    id=sid,
                    organisation_id=doc.organisation_id,
                    document_version_id=version.id,
                    parent_id=section_ids.get(s.parent) if s.parent is not None else None,
                    ordinal=s.index,
                    title=s.title[:2000],
                    level=s.level,
                    page_start=s.page_start,
                    page_end=s.page_end,
                    text=s.text,
                )
            )
            await db.flush()

        titles = {s.index: s.title for s in structured.sections}
        embed_inputs = [f"{titles.get(c.section, '')}\n{c.text}" for c in structured.chunks]
        try:
            vectors = (
                await router.embed(embed_inputs, org_id=doc.organisation_id) if embed_inputs else []
            )
        except Exception as exc:
            raise AppError(f"Embedding with {router.model_for(Task.EMBED)} failed: {exc}") from exc
        for c, vec in zip(structured.chunks, vectors, strict=True):
            db.add(
                SourceChunk(
                    organisation_id=doc.organisation_id,
                    document_version_id=version.id,
                    section_id=section_ids[c.section],
                    ordinal=c.ordinal,
                    kind=c.kind,
                    page_number=c.page_number,
                    text=c.text,
                    token_count=estimate_tokens(c.text),
                    meta=c.meta,
                    embedding=vec,
                )
            )
        await db.execute(
            update(Document)
            .where(Document.id == doc.id)
            .values(status="ready", page_count=structured.page_count, error=None)
        )
        await db.commit()
        log.info(
            "document_ingested",
            document_id=str(doc.id),
            sections=len(structured.sections),
            chunks=len(structured.chunks),
        )
        return version.id
    except Exception as exc:
        await db.rollback()
        await db.execute(
            update(Document)
            .where(Document.id == document_id)
            .values(status="failed", error=str(exc)[:2000])
        )
        await db.commit()
        raise
