"""Hybrid retrieval: pgvector cosine + Postgres full-text (ts_rank) + pg_trgm word similarity
(catches product names, codes and typos that stemming misses), fused with RRF, then an optional
rerank via ml-service (skipped for 5 minutes after a failure, e.g. when it isn't installed).
Context is element-first: the selected block's source_chunk_ids lead, related chunks follow
(blueprint §14.1 B)."""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.clients.ml import MLServiceClient
from less_api.config import Settings
from less_api.db.models import DocumentSection, DocumentVersion, SourceChunk
from less_api.llm import LLMError, ModelRouter
from less_api.logging import get_logger
from less_api.retrieval.fusion import reciprocal_rank_fusion

log = get_logger(__name__)


@dataclass(slots=True)
class EvidenceChunk:
    id: str
    document_id: str
    page_number: int | None
    section: str | None
    text: str
    origin: str  # "element" | "retrieved"
    score: float = 0.0


def _parse_ids(ids: list[str]) -> list[uuid.UUID]:
    out: list[uuid.UUID] = []
    for raw in ids:
        try:
            out.append(uuid.UUID(str(raw)))
        except ValueError:
            continue
    return out


async def load_chunks(
    db: AsyncSession, org_id: uuid.UUID, ids: list[str], origin: str = "element"
) -> list[EvidenceChunk]:
    """Load chunks by id with provenance, preserving the order of `ids`."""
    uuids = _parse_ids(ids)
    if not uuids:
        return []
    stmt = (
        select(
            SourceChunk.id,
            SourceChunk.text,
            SourceChunk.page_number,
            DocumentVersion.document_id,
            DocumentSection.title,
        )
        .join(DocumentVersion, DocumentVersion.id == SourceChunk.document_version_id)
        .outerjoin(DocumentSection, DocumentSection.id == SourceChunk.section_id)
        .where(SourceChunk.id.in_(uuids), SourceChunk.organisation_id == org_id)
    )
    rows = {r.id: r for r in (await db.execute(stmt)).all()}
    return [
        EvidenceChunk(
            id=str(u),
            document_id=str(rows[u].document_id),
            page_number=rows[u].page_number,
            section=rows[u].title,
            text=rows[u].text,
            origin=origin,
        )
        for u in uuids
        if u in rows
    ]


TRGM_MIN = 0.3
RERANK_RETRY_S = 300.0


class HybridRetriever:
    def __init__(self, router: ModelRouter, ml: MLServiceClient, settings: Settings) -> None:
        self.router = router
        self.ml = ml
        self.settings = settings
        self._rerank_down_until = 0.0

    async def search(
        self,
        db: AsyncSession,
        *,
        org_id: uuid.UUID,
        document_version_id: uuid.UUID,
        query: str,
        limit: int | None = None,
    ) -> list[tuple[str, float]]:
        """Return fused (chunk_id, rrf_score) pairs, best first."""
        n = limit or self.settings.retrieval_candidates
        scope = (
            SourceChunk.document_version_id == document_version_id,
            SourceChunk.organisation_id == org_id,
        )
        vector_ids: list[str] = []
        try:
            [qvec] = await self.router.embed([query], org_id=org_id)
            distance = SourceChunk.embedding.cosine_distance(qvec)
            vstmt = (
                select(SourceChunk.id)
                .where(*scope, SourceChunk.embedding.is_not(None))
                .order_by(distance)
                .limit(n)
            )
            vector_ids = [str(r) for r in (await db.scalars(vstmt)).all()]
        except LLMError:
            log.warning("vector_search_skipped_embedding_failed")

        tsq = func.websearch_to_tsquery("english", query)
        rank = func.ts_rank(SourceChunk.tsv, tsq)
        fstmt = (
            select(SourceChunk.id)
            .where(*scope, SourceChunk.tsv.op("@@")(tsq))
            .order_by(rank.desc())
            .limit(n)
        )
        text_ids = [str(r) for r in (await db.scalars(fstmt)).all()]

        trgm = func.word_similarity(query[:200], SourceChunk.text)
        gstmt = select(SourceChunk.id).where(*scope, trgm > TRGM_MIN).order_by(trgm.desc()).limit(n)
        trgm_ids = [str(r) for r in (await db.scalars(gstmt)).all()]
        return reciprocal_rank_fusion([vector_ids, text_ids, trgm_ids], k=self.settings.rrf_k)[:n]

    async def rerank(
        self, query: str, chunks: list[EvidenceChunk], top_k: int
    ) -> list[EvidenceChunk]:
        if (
            not chunks
            or not self.settings.rerank_enabled
            or time.monotonic() < self._rerank_down_until
        ):
            return chunks[:top_k]
        try:
            hits = await self.ml.rerank(query, [c.text for c in chunks], top_k)
        except Exception as exc:
            log.warning("rerank_unavailable", error=str(exc)[:200])
            self._rerank_down_until = time.monotonic() + RERANK_RETRY_S
            return chunks[:top_k]
        out: list[EvidenceChunk] = []
        for h in hits:
            if 0 <= h.index < len(chunks):
                chunk = chunks[h.index]
                chunk.score = h.score
                out.append(chunk)
        return out[:top_k] or chunks[:top_k]

    async def element_context(
        self,
        db: AsyncSession,
        *,
        org_id: uuid.UUID,
        document_version_id: uuid.UUID | None,
        element_chunk_ids: list[str],
        query: str,
        top_k: int | None = None,
    ) -> list[EvidenceChunk]:
        """Element chunks first, then related retrieved chunks (reranked), within a char budget."""
        k = top_k or self.settings.retrieval_top_k
        element = await load_chunks(db, org_id, element_chunk_ids, "element")
        related: list[EvidenceChunk] = []
        if document_version_id is not None and len(element) < k:
            fused = await self.search(
                db, org_id=org_id, document_version_id=document_version_id, query=query
            )
            seen = {c.id for c in element}
            candidate_ids = [cid for cid, _ in fused if cid not in seen]
            scores = dict(fused)
            related = await load_chunks(db, org_id, candidate_ids, "retrieved")
            for c in related:
                c.score = scores.get(c.id, 0.0)
            related = await self.rerank(query, related, k - len(element))
        budget = self.settings.context_char_budget
        out: list[EvidenceChunk] = []
        used = 0
        for chunk in [*element, *related][:k]:
            if used + len(chunk.text) > budget and out:
                break
            if len(chunk.text) > budget:
                chunk.text = chunk.text[:budget]
            out.append(chunk)
            used += len(chunk.text)
        return out
