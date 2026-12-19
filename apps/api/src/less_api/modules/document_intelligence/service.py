"""Document intelligence (blueprint §5): key facts, summary, stakeholder requirements, then Furrow.

Grounding rules enforced in code, not just in the prompt:
- the model sees passages labelled C1..Cn and cites labels; labels are mapped back to chunk ids,
- a key fact with no valid citation, or with a number that its cited passages don't contain,
  is dropped,
- a requirement marked addressed/partial with no valid evidence is downgraded to `gap`,
  and a `gap` never carries evidence. A gap means the document does not establish it; it
  does not mean the claim is false (§5.4).
"""

from __future__ import annotations

import uuid
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from less_api.db.models import (
    DocumentAnalysis,
    DocumentVersion,
    SourceChunk,
    StakeholderRequirement,
)
from less_api.errors import NotFoundError
from less_api.llm import ChatMessage, LLMError, ModelRouter, Task
from less_api.logging import get_logger
from less_api.modules.furrow.service import run_friction
from less_api.modules.stakeholders.service import persona_by_id
from less_api.retrieval.hybrid import HybridRetriever
from less_api.validators import unsupported_numbers

log = get_logger(__name__)

FACTS_CONTEXT_CHARS = 6000
PER_CHUNK_CHARS = 700
REQ_TOP_K = 8
MAX_FACTS = 12

FactKind = Literal["number", "date", "claim", "commitment", "entity", "capability"]
ReqStatus = Literal["addressed", "partial", "gap"]


class KeyFactLLM(BaseModel):
    text: str
    kind: str = "claim"
    sources: list[str] = Field(default_factory=list)


class FactsLLM(BaseModel):
    doc_type: str = ""
    summary: str = ""
    summary_sources: list[str] = Field(default_factory=list)
    key_facts: list[KeyFactLLM] = Field(default_factory=list)


class RequirementLLM(BaseModel):
    need: str
    status: ReqStatus = "gap"
    evidence: list[str] = Field(default_factory=list)
    note: str = ""

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, v: object) -> object:
        s = str(v).strip().lower()
        return {"covered": "addressed", "partially": "partial", "missing": "gap"}.get(s, s)


class RequirementsLLM(BaseModel):
    requirements: list[RequirementLLM] = Field(default_factory=list)


FACTS_SYSTEM = """TASK: key_facts. You extract the key facts from a business document.
Return JSON: {"doc_type": short label (e.g. "product brochure", "sales proposal"),
"summary": 2 sentences, "summary_sources": ["C1", ...],
"key_facts": [{"text": one short factual statement, "kind": "number"|"date"|"claim"|
"commitment"|"entity"|"capability", "sources": ["C3"]}]}
Rules: use ONLY the passages. Copy numbers, prices, dates and names exactly. Every fact cites
the passage labels it comes from. At most 10 facts, most important first. No opinions."""

REQUIREMENTS_SYSTEM = """TASK: requirements. You check whether a document answers what one
stakeholder needs to know. For EACH need listed, return:
{"requirements": [{"need": need text, "status": "addressed"|"partial"|"gap",
"evidence": ["C2", ...], "note": one short sentence}]}
- addressed: the passages state it clearly. partial: mentioned but incomplete or vague.
- gap: the passages do not establish it (evidence must be []).
- Cite only passage labels that support the status. Use ONLY the passages."""


def _label(
    chunks: list[SourceChunk], per_chunk: int, budget: int
) -> tuple[str, dict[str, SourceChunk]]:
    labels: dict[str, SourceChunk] = {}
    parts: list[str] = []
    used = 0
    for i, c in enumerate(chunks, start=1):
        text = c.text[:per_chunk]
        if used + len(text) > budget and parts:
            break
        label = f"C{i}"
        labels[label] = c
        page = f" p.{c.page_number}" if c.page_number else ""
        parts.append(f"[{label}{page}] {text}")
        used += len(text)
    return "\n\n".join(parts), labels


def spread(chunks: list[SourceChunk], n: int) -> list[SourceChunk]:
    """Pick up to n chunks spread across the whole document (not just the first pages)."""
    if len(chunks) <= n:
        return chunks
    step = len(chunks) / n
    return [chunks[int(i * step)] for i in range(n)]


def _map(labels: dict[str, SourceChunk], refs: list[str]) -> list[SourceChunk]:
    out: list[SourceChunk] = []
    for r in refs:
        c = labels.get(str(r).strip().strip("[]"))
        if c is not None and c not in out:
            out.append(c)
    return out


def accept_facts(result: FactsLLM, labels: dict[str, SourceChunk]) -> list[dict[str, Any]]:
    facts: list[dict[str, Any]] = []
    for f in result.key_facts:
        cited = _map(labels, f.sources)
        text = f.text.strip()
        if not text or not cited:
            continue
        if unsupported_numbers(text, "\n".join(c.text for c in cited)):
            log.info("key_fact_dropped_unsupported_number", fact=text[:120])
            continue
        kind = f.kind if f.kind in FactKind.__args__ else "claim"  # type: ignore[attr-defined]
        facts.append(
            {"text": text[:400], "kind": kind, "source_chunk_ids": [str(c.id) for c in cited]}
        )
        if len(facts) >= MAX_FACTS:
            break
    return facts


def accept_requirements(
    result: RequirementsLLM, labels: dict[str, SourceChunk], needs: list[str]
) -> list[dict[str, Any]]:
    by_need = {r.need.strip().lower(): r for r in result.requirements}
    out: list[dict[str, Any]] = []
    for i, need in enumerate(needs):
        r = by_need.get(need.lower()) or next(
            (x for x in result.requirements if need.lower() in x.need.lower()), None
        )
        if r is None:
            out.append(
                {"requirement": need, "status": "gap", "evidence_chunk_ids": [],
                 "note": "No passage retrieved for this need establishes it.", "ordinal": i}
            )  # fmt: skip
            continue
        cited = _map(labels, r.evidence)
        status = r.status
        if status != "gap" and not cited:
            status = "gap"
        if status == "gap":
            cited = []
        out.append(
            {
                "requirement": need,
                "status": status,
                "evidence_chunk_ids": [str(c.id) for c in cited],
                "note": r.note.strip()[:400] or None,
                "ordinal": i,
            }
        )
    return out


async def mark_analysis_pending(
    factory: async_sessionmaker[AsyncSession],
    version_id: uuid.UUID,
    org_id: uuid.UUID,
    roles: list[str],
) -> None:
    async with factory() as db:
        stmt = insert(DocumentAnalysis).values(
            organisation_id=org_id, document_version_id=version_id, status="pending", roles=roles
        )
        await db.execute(
            stmt.on_conflict_do_update(
                index_elements=["document_version_id"],
                set_={"status": "pending", "stage": None, "error": None, "roles": roles},
            )
        )
        await db.commit()


async def _update(
    factory: async_sessionmaker[AsyncSession], version_id: uuid.UUID, **values: Any
) -> None:
    async with factory() as db:
        row = await db.scalar(
            select(DocumentAnalysis).where(DocumentAnalysis.document_version_id == version_id)
        )
        if row is not None:
            for k, v in values.items():
                setattr(row, k, v)
            await db.commit()


async def analyse_document_version(
    factory: async_sessionmaker[AsyncSession],
    router: ModelRouter,
    retriever: HybridRetriever,
    version_id: uuid.UUID,
    *,
    roles: list[str],
    llm_max_chunks: int = 8,
) -> dict[str, Any]:
    try:
        return await _analyse(
            factory, router, retriever, version_id, roles=roles, llm_max_chunks=llm_max_chunks
        )
    except Exception as exc:
        await _update(factory, version_id, status="failed", stage=None, error=str(exc)[:2000])
        raise


async def _analyse(
    factory: async_sessionmaker[AsyncSession],
    router: ModelRouter,
    retriever: HybridRetriever,
    version_id: uuid.UUID,
    *,
    roles: list[str],
    llm_max_chunks: int,
) -> dict[str, Any]:
    async with factory() as db:
        version = await db.get(DocumentVersion, version_id)
        if version is None:
            raise NotFoundError("Document version not found")
        org = version.organisation_id
        chunks = list(
            (
                await db.scalars(
                    select(SourceChunk)
                    .where(SourceChunk.document_version_id == version_id)
                    .order_by(SourceChunk.ordinal)
                )
            ).all()
        )
    errors: list[str] = []
    await _update(factory, version_id, status="running", stage="key_facts")

    # 1. key facts + summary
    context, labels = _label(spread(chunks, 14), PER_CHUNK_CHARS, FACTS_CONTEXT_CHARS)
    messages: list[ChatMessage] = [
        {"role": "system", "content": FACTS_SYSTEM},
        {"role": "user", "content": f"Passages:\n\n{context}"},
    ]
    facts: list[dict[str, Any]] = []
    try:
        result = await router.chat_json(Task.ANALYSE, messages, FactsLLM, org_id=org)
        facts = accept_facts(result, labels)
        summary_cited = _map(labels, result.summary_sources)
        summary = result.summary.strip()
        if summary and (
            not summary_cited
            or unsupported_numbers(summary, "\n".join(c.text for c in summary_cited))
        ):
            summary = ""  # an uncited or number-mismatched summary is not shown
        await _update(
            factory,
            version_id,
            doc_type=(result.doc_type or "")[:64] or None,
            summary=summary or None,
            summary_chunk_ids=[str(c.id) for c in summary_cited] if summary else [],
            key_facts=facts,
            stage="requirements",
        )
    except LLMError as exc:
        errors.append(f"key_facts: {exc}"[:300])
        await _update(factory, version_id, stage="requirements")

    # 2. stakeholder requirements per role (hybrid retrieval on the role's needs)
    n_reqs = 0
    for role in roles:
        persona = persona_by_id(role)
        if persona is None:
            continue
        query = f"{persona.name}: " + ", ".join(persona.needs)
        try:
            async with factory() as db:
                fused = await retriever.search(
                    db, org_id=org, document_version_id=version_id, query=query, limit=REQ_TOP_K
                )
            ids = {uuid.UUID(cid) for cid, _ in fused}
            picked = [c for c in chunks if c.id in ids] or spread(chunks, REQ_TOP_K)
            ctx, rlabels = _label(picked, PER_CHUNK_CHARS, FACTS_CONTEXT_CHARS)
            rmessages: list[ChatMessage] = [
                {"role": "system", "content": REQUIREMENTS_SYSTEM},
                {
                    "role": "user",
                    "content": f"Stakeholder: {persona.name}\nNeeds:\n"
                    + "\n".join(f"- {n}" for n in persona.needs)
                    + f"\n\nPassages:\n\n{ctx}",
                },
            ]
            res = await router.chat_json(Task.ANALYSE, rmessages, RequirementsLLM, org_id=org)
            reqs = accept_requirements(res, rlabels, persona.needs)
        except LLMError as exc:
            errors.append(f"requirements[{role}]: {exc}"[:300])
            continue
        async with factory() as db:
            await db.execute(
                delete(StakeholderRequirement).where(
                    StakeholderRequirement.document_version_id == version_id,
                    StakeholderRequirement.role == role,
                )
            )
            for r in reqs:
                db.add(
                    StakeholderRequirement(
                        organisation_id=org, document_version_id=version_id, role=role, **r
                    )
                )
            await db.commit()
        n_reqs += len(reqs)

    # 3. Furrow friction (deterministic pre-pass always runs; LLM pass best-effort)
    await _update(factory, version_id, stage="friction")
    friction = await run_friction(factory, router, version_id, llm_max_chunks=llm_max_chunks)
    if friction.get("llm_errors"):
        errors.append(f"friction: {friction['llm_errors']} LLM batch(es) failed")

    await _update(
        factory,
        version_id,
        status="ready",
        stage=None,
        error="; ".join(errors) or None,
    )
    return {"key_facts": len(facts), "requirements": n_reqs, **friction, "errors": errors}
