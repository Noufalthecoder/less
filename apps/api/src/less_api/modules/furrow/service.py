"""Furrow analysis run over one document version: pre-pass + LLM pass, persisted."""

from __future__ import annotations

import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from less_api.db.models import DocumentVersion, FrictionFinding, SourceChunk
from less_api.errors import NotFoundError
from less_api.llm import LLMError, ModelRouter, Task
from less_api.logging import get_logger
from less_api.modules.furrow.detect import (
    ChunkView,
    Finding,
    LLMFindings,
    accept_llm_findings,
    batch_messages,
    overlaps,
    prepass,
    select_llm_chunks,
)

log = get_logger(__name__)

LLM_BATCH = 3


async def load_chunk_views(db: AsyncSession, version_id: uuid.UUID) -> list[ChunkView]:
    rows = (
        await db.scalars(
            select(SourceChunk)
            .where(SourceChunk.document_version_id == version_id)
            .order_by(SourceChunk.ordinal)
        )
    ).all()
    return [
        ChunkView(c.id, c.section_id, c.kind, c.page_number, c.text, dict(c.meta or {}))
        for c in rows
    ]


async def run_friction(
    factory: async_sessionmaker[AsyncSession],
    router: ModelRouter,
    version_id: uuid.UUID,
    *,
    use_llm: bool = True,
    llm_max_chunks: int = 8,
) -> dict[str, int]:
    async with factory() as db:
        version = await db.get(DocumentVersion, version_id)
        if version is None:
            raise NotFoundError("Document version not found")
        org = version.organisation_id
        chunks = await load_chunk_views(db, version_id)

    findings: list[Finding] = prepass(chunks)
    n_pre = len(findings)
    llm_errors = 0
    n_llm = 0
    if use_llm and llm_max_chunks > 0:
        selected = select_llm_chunks(chunks, findings, llm_max_chunks)
        for i in range(0, len(selected), LLM_BATCH):
            messages, labels = batch_messages(selected[i : i + LLM_BATCH])
            try:
                result = await router.chat_json(
                    Task.ANALYSE,
                    messages,
                    LLMFindings,
                    org_id=org,  # type: ignore[arg-type]
                )
            except LLMError as exc:
                llm_errors += 1
                log.warning("furrow_llm_batch_failed", error=str(exc)[:300])
                continue
            for f in accept_llm_findings(result, labels):
                if not any(overlaps(f, g) for g in findings):
                    findings.append(f)
                    n_llm += 1

    async with factory() as db:
        await db.execute(
            delete(FrictionFinding).where(FrictionFinding.document_version_id == version_id)
        )
        for f in findings:
            db.add(
                FrictionFinding(
                    organisation_id=org,
                    document_version_id=version_id,
                    section_id=f.section_id,
                    chunk_id=f.chunk_id,
                    category=f.category,
                    severity=f.severity,
                    excerpt=f.excerpt,
                    explanation=f.explanation,
                    treatment=f.treatment,
                    affected_roles=f.affected_roles,
                    detector=f.detector,
                    details=f.details,
                )
            )
        await db.commit()
    log.info("friction_analysed", version_id=str(version_id), heuristic=n_pre, llm=n_llm)
    return {"heuristic": n_pre, "llm": n_llm, "llm_errors": llm_errors}
