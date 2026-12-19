"""Brochure generation (worker side): qwen2.5 JSON output into the Brochure/Page/Block schema.

- Pages are planned deterministically from the section tree (no LLM needed for that).
- Each page is generated from its own sections' chunks only, labelled C1..Cn so the model
  never has to copy UUIDs; labels are mapped back to source_chunk_ids.
- Every factual block must cite at least one chunk; uncited factual blocks are dropped.
- Pricing/date/legal blocks are locked.
- If the LLM fails for a page, a deterministic extractive page is produced instead.
- llama3.2 assigns stakeholder role tags (general brochures only).

Per-stakeholder brochures (brochure.role set): sections are ranked by bge-m3 similarity between
the role's needs (+ the author's keywords) and each section's chunks; the top sections become
pages, kept in document order. The first page is an overview for that role built from the
validated key facts and, when the source doesn't establish one of the role's needs, a clearly
labelled "not covered by the source" notice (it states an absence, so it cites nothing).
Every generated number must appear in the block's cited chunks, else the block is dropped.
"""

from __future__ import annotations

import html
import re
import uuid
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.db.models import (
    Brochure,
    BrochurePage,
    BrochureVersion,
    DocumentAnalysis,
    DocumentSection,
    SourceChunk,
    StakeholderRequirement,
)
from less_api.errors import ConflictError, NotFoundError
from less_api.llm import ChatMessage, LLMError, ModelRouter, Task
from less_api.logging import get_logger
from less_api.modules.generation.locking import should_lock
from less_api.modules.stakeholders.service import DEFAULT_PERSONAS, Persona, persona_by_id
from less_api.modules.studio.service import block_plain_text
from less_api.schemas.contract import FACTUAL_BLOCK_TYPES, Block
from less_api.validators import unsupported_numbers

log = get_logger(__name__)

MAX_PAGES = 8
PAGE_CONTEXT_CHARS = 5000
_TAG = re.compile(r"<[^>]+>")


@dataclass(slots=True)
class PagePlan:
    title: str
    chunks: list[SourceChunk]


class GeneratedBlock(BaseModel):
    type: str
    content: dict[str, Any]
    sources: list[str] = Field(default_factory=list)


class GeneratedPage(BaseModel):
    title: str
    blocks: list[GeneratedBlock]


class RoleAssignment(BaseModel):
    page: int
    roles: list[str] = Field(default_factory=list)


class RoleTags(BaseModel):
    pages: list[RoleAssignment] = Field(default_factory=list)


GENERATE_SYSTEM = """TASK: brochure_page.
You turn source passages into one page of a clear business brochure.
Return JSON: {"title": str, "blocks": [{"type": ..., "content": {...}, "sources": ["C1", ...]}]}.
Block types and content:
- heading {"text": str, "level": 2}
- text {"html": "plain sentences, no markup"}
- list {"items": [str], "ordered": false}
- table {"columns": [str], "rows": [[str]], "caption": str}
- callout {"tone": "info"|"warning"|"success", "title": str, "body": str}
- metric {"label": str, "value": str, "unit": str}
- chart {"kind": "bar"|"line"|"pie", "title": str, "data": [{"label": str, "value": number}]}
Rules: use ONLY facts in the passages; every non-heading block lists the passage labels it uses
in "sources"; copy numbers, currencies, dates and names exactly; be concise (3-7 blocks);
never invent prices, dates or commitments."""


def plan_pages(sections: list[DocumentSection], chunks: list[SourceChunk]) -> list[PagePlan]:
    by_section: dict[uuid.UUID | None, list[SourceChunk]] = {}
    for c in sorted(chunks, key=lambda c: c.ordinal):
        by_section.setdefault(c.section_id, []).append(c)
    if not sections:
        ordered = sorted(chunks, key=lambda c: c.ordinal)
        return [
            PagePlan(f"Part {i // 6 + 1}", ordered[i : i + 6]) for i in range(0, len(ordered), 6)
        ][:MAX_PAGES]
    top_level = min(s.level for s in sections)
    plans: list[PagePlan] = []
    for s in sorted(sections, key=lambda s: s.ordinal):
        own = by_section.get(s.id, [])
        if s.level == top_level or not plans:
            plans.append(PagePlan(s.title, list(own)))
        else:
            plans[-1].chunks.extend(own)
    plans = [p for p in plans if p.chunks]
    while len(plans) > MAX_PAGES:
        smallest = min(range(1, len(plans)), key=lambda i: len(plans[i].chunks))
        plans[smallest - 1].chunks.extend(plans.pop(smallest).chunks)
    return plans


def _context(plan: PagePlan) -> tuple[str, dict[str, str]]:
    labels: dict[str, str] = {}
    parts: list[str] = []
    used = 0
    for i, c in enumerate(plan.chunks, start=1):
        if used >= PAGE_CONTEXT_CHARS:
            break
        text = c.text[: PAGE_CONTEXT_CHARS - used]
        used += len(text)
        label = f"C{i}"
        labels[label] = str(c.id)
        page = f" p.{c.page_number}" if c.page_number else ""
        parts.append(f"[{label}{page}] {text}")
    return "\n\n".join(parts), labels


def _clean_text_html(content: dict[str, Any]) -> dict[str, Any]:
    raw = str(content.get("html") or content.get("text") or "")
    plain = html.unescape(_TAG.sub(" ", raw))
    paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n\s*\n", plain)]
    return {"html": "".join(f"<p>{html.escape(p)}</p>" for p in paras if p)}


def finalize_blocks(
    generated: list[GeneratedBlock],
    labels: dict[str, str],
    chunk_text: dict[str, str] | None = None,
) -> list[Block]:
    """Validate against the contract, map labels to chunk ids, drop uncited facts, drop blocks
    whose numbers are not in their cited chunks, apply locks."""
    chunk_text = chunk_text or {}
    out: list[Block] = []
    for g in generated:
        if g.type not in {"heading", *FACTUAL_BLOCK_TYPES}:
            continue
        sources = list(dict.fromkeys(labels[s] for s in g.sources if s in labels))
        if g.type in FACTUAL_BLOCK_TYPES and not sources:
            continue
        content = _clean_text_html(g.content) if g.type == "text" else g.content
        try:
            block = Block(
                id=f"b_{uuid.uuid4().hex[:12]}",
                type=g.type,
                content=content,
                source_chunk_ids=sources,
            )
        except ValidationError:
            continue
        plain = block_plain_text(block.model_dump())
        if chunk_text and g.type in FACTUAL_BLOCK_TYPES:
            evidence = "\n".join(chunk_text.get(s, "") for s in sources)
            bad = unsupported_numbers(plain, evidence)
            if bad:
                log.info(
                    "generated_block_dropped_unsupported_numbers", numbers=[str(b) for b in bad]
                )
                continue
        block.locked = should_lock(block.model_dump(), plain)
        out.append(block)
    return out


def extractive_blocks(plan: PagePlan) -> list[Block]:
    """Deterministic fallback: heading + one block per source chunk, verbatim."""
    blocks = [
        Block(
            id=f"b_{uuid.uuid4().hex[:12]}",
            type="heading",
            content={"text": plan.title, "level": 2},
        )
    ]
    for c in plan.chunks[:8]:
        table = (c.meta or {}).get("table")
        if c.kind == "table" and isinstance(table, dict) and table.get("columns"):
            content: dict[str, Any] = {
                "columns": [str(x) for x in table["columns"]],
                "rows": [[str(x) for x in r] for r in table.get("rows", [])],
            }
            if (c.meta or {}).get("caption"):
                content["caption"] = str(c.meta["caption"])
            btype = "table"
        else:
            content, btype = _clean_text_html({"html": c.text}), "text"
        b = Block(
            id=f"b_{uuid.uuid4().hex[:12]}",
            type=btype,
            content=content,
            source_chunk_ids=[str(c.id)],
        )
        b.locked = should_lock(b.model_dump(), block_plain_text(b.model_dump()))
        blocks.append(b)
    return blocks


async def _role_tags(router: ModelRouter, titles: list[str], org_id: uuid.UUID) -> list[list[str]]:
    ids = [p.id for p in DEFAULT_PERSONAS]
    listing = "\n".join(f"{i}. {t}" for i, t in enumerate(titles))
    messages: list[ChatMessage] = [
        {
            "role": "system",
            "content": "Assign brochure pages to the stakeholder roles that care most about them. "
            f"Roles: {', '.join(ids)}. Reply JSON "
            '{"pages": [{"page": index, "roles": [role, ...]}]}.',
        },
        {"role": "user", "content": listing},
    ]
    try:
        result = await router.chat_json(Task.CLASSIFY, messages, RoleTags, org_id=org_id)
    except LLMError:
        return [[] for _ in titles]
    tags: list[list[str]] = [[] for _ in titles]
    for a in result.pages:
        if 0 <= a.page < len(titles):
            tags[a.page] = [r for r in dict.fromkeys(a.roles) if r in ids]
    return tags


def _cosine(a: list[float], b: list[float]) -> float:
    num = sum(x * y for x, y in zip(a, b, strict=False))
    da = sum(x * x for x in a) ** 0.5
    db_ = sum(y * y for y in b) ** 0.5
    return num / (da * db_) if da and db_ else 0.0


async def plan_role_pages(
    router: ModelRouter,
    sections: list[DocumentSection],
    chunks: list[SourceChunk],
    persona: Persona,
    keywords: list[str],
    max_pages: int,
    org_id: uuid.UUID,
) -> list[PagePlan]:
    """Rank sections for this stakeholder; keep the best `max_pages` in document order."""
    plans = plan_pages(sections, chunks)
    if len(plans) <= max_pages:
        return plans
    query = f"{persona.name}: {', '.join(persona.needs)}"
    if keywords:
        query += ". Focus: " + ", ".join(keywords)
    kw = [k.lower() for k in keywords]
    try:
        [qvec] = await router.embed([query], org_id=org_id)
    except LLMError:
        qvec = []

    def score(plan: PagePlan) -> float:
        sims = [
            _cosine(qvec, list(c.embedding))
            for c in plan.chunks
            if qvec and c.embedding is not None
        ]
        text = " ".join(c.text.lower() for c in plan.chunks)
        lexical = sum(text.count(k) for k in kw) + sum(text.count(n.lower()) for n in persona.needs)
        return (max(sims) if sims else 0.0) + 0.05 * min(lexical, 6)

    ranked = sorted(range(len(plans)), key=lambda i: -score(plans[i]))[:max_pages]
    return [plans[i] for i in sorted(ranked)]


async def overview_page(
    db: AsyncSession, brochure: Brochure, persona: Persona, document_version_id: uuid.UUID
) -> tuple[str, list[Block]] | None:
    """Role overview from the validated document intelligence (no LLM call)."""
    analysis = await db.scalar(
        select(DocumentAnalysis).where(DocumentAnalysis.document_version_id == document_version_id)
    )
    reqs = (
        await db.scalars(
            select(StakeholderRequirement)
            .where(
                StakeholderRequirement.document_version_id == document_version_id,
                StakeholderRequirement.role == persona.id,
            )
            .order_by(StakeholderRequirement.ordinal)
        )
    ).all()
    blocks: list[Block] = []

    def bid() -> str:
        return f"b_{uuid.uuid4().hex[:12]}"

    blocks.append(
        Block(id=bid(), type="heading", content={"text": f"For the {persona.name}", "level": 2})
    )
    if analysis and analysis.summary and analysis.summary_chunk_ids:
        blocks.append(
            Block(
                id=bid(),
                type="text",
                content=_clean_text_html({"html": analysis.summary}),
                source_chunk_ids=list(analysis.summary_chunk_ids),
            )
        )
    addressed = [r for r in reqs if r.status in ("addressed", "partial") and r.evidence_chunk_ids]
    if addressed:
        blocks.append(
            Block(
                id=bid(),
                type="list",
                content={
                    "items": [
                        f"{r.requirement[:1].upper()}{r.requirement[1:]}: {r.note}"
                        if r.note
                        else r.requirement
                        for r in addressed
                    ],
                    "ordered": False,
                },
                source_chunk_ids=list(
                    dict.fromkeys(c for r in addressed for c in r.evidence_chunk_ids)
                ),
            )
        )
    facts = [f for f in (analysis.key_facts if analysis else []) if f.get("source_chunk_ids")]
    if facts:
        blocks.append(
            Block(
                id=bid(),
                type="list",
                content={"items": [str(f["text"]) for f in facts[:6]], "ordered": False},
                source_chunk_ids=list(
                    dict.fromkeys(c for f in facts[:6] for c in f["source_chunk_ids"])
                ),
            )
        )
    gaps = [r.requirement for r in reqs if r.status == "gap"]
    if gaps:
        blocks.append(
            Block(
                id=bid(),
                type="callout",
                content={
                    "tone": "warning",
                    "title": "Not covered by the source document",
                    "body": "The source does not establish: " + "; ".join(gaps) + ".",
                },
            )
        )
    for b in blocks:
        b.locked = should_lock(b.model_dump(), block_plain_text(b.model_dump()))
    if len(blocks) <= 1:
        return None
    return f"Overview for {persona.name}", blocks


def _page_messages(
    plan: PagePlan, context: str, persona: Persona | None, keywords: list[str]
) -> list[ChatMessage]:
    audience = ""
    if persona is not None:
        audience = (
            f"\nAudience: {persona.name}. They care about: {', '.join(persona.needs)}. "
            "Lead with what matters to them; skip details they do not need."
        )
    if keywords:
        audience += (
            "\nThe author wants these themes emphasised where the passages support them: "
            + ", ".join(keywords)
            + "."
        )
    return [
        {"role": "system", "content": GENERATE_SYSTEM + audience},
        {"role": "user", "content": f"Page topic: {plan.title}\n\nPassages:\n{context}"},
    ]


async def generate_brochure(db: AsyncSession, router: ModelRouter, brochure_id: uuid.UUID) -> int:
    brochure = await db.get(Brochure, brochure_id)
    if brochure is None:
        raise NotFoundError("Brochure not found")
    draft = await db.scalar(
        select(BrochureVersion).where(
            BrochureVersion.brochure_id == brochure_id, BrochureVersion.status == "draft"
        )
    )
    if draft is None or draft.document_version_id is None:
        raise ConflictError("Brochure draft has no source document version")
    org = brochure.organisation_id
    settings = dict(brochure.settings or {})
    persona = persona_by_id(brochure.role)
    keywords = [str(k) for k in settings.get("keywords", []) if str(k).strip()][:12]
    max_pages = int(settings.get("max_pages") or MAX_PAGES)
    doc_version_id = draft.document_version_id
    draft_id = draft.id
    await db.execute(
        update(Brochure)
        .where(Brochure.id == brochure_id)
        .values(generation_status="running", generation_error=None)
    )
    await db.commit()
    try:
        sections = list(
            (
                await db.scalars(
                    select(DocumentSection).where(
                        DocumentSection.document_version_id == doc_version_id
                    )
                )
            ).all()
        )
        chunks = list(
            (
                await db.scalars(
                    select(SourceChunk).where(SourceChunk.document_version_id == doc_version_id)
                )
            ).all()
        )
        chunk_text = {str(c.id): c.text for c in chunks}
        pages: list[tuple[str, list[Block]]] = []
        if persona is not None:
            overview = await overview_page(db, brochure, persona, doc_version_id)
            if overview is not None:
                pages.append(overview)
            plans = await plan_role_pages(
                router, sections, chunks, persona, keywords, max(1, max_pages - len(pages)), org
            )
        else:
            plans = plan_pages(sections, chunks)[:max_pages]
        for plan in plans:
            context, labels = _context(plan)
            try:
                gen = await router.chat_json(
                    Task.GENERATE, _page_messages(plan, context, persona, keywords),
                    GeneratedPage, org_id=org,
                )  # fmt: skip
                blocks = finalize_blocks(gen.blocks, labels, chunk_text)
                title = gen.title.strip() or plan.title
                if not any(b.type in FACTUAL_BLOCK_TYPES for b in blocks):
                    raise LLMError("no cited factual blocks")
            except LLMError as exc:
                log.warning("page_generation_fallback", page=plan.title, error=str(exc))
                blocks, title = extractive_blocks(plan), plan.title
            pages.append((title[:300], blocks))

        if persona is not None:
            tags = [[persona.id] for _ in pages]
        else:
            tags = await _role_tags(router, [t for t, _ in pages], org) if pages else []
        await db.execute(delete(BrochurePage).where(BrochurePage.brochure_version_id == draft_id))
        for order, ((title, blocks), roles) in enumerate(zip(pages, tags, strict=True)):
            db.add(
                BrochurePage(
                    organisation_id=org,
                    brochure_version_id=draft_id,
                    title=title,
                    order=order,
                    role_tags=roles,
                    blocks=[b.model_dump() for b in blocks],
                )
            )
        await db.execute(
            update(Brochure).where(Brochure.id == brochure_id).values(generation_status="ready")
        )
        await db.commit()
        log.info("brochure_generated", brochure_id=str(brochure_id), pages=len(pages))
        return len(pages)
    except Exception as exc:
        await db.rollback()
        await db.execute(
            update(Brochure)
            .where(Brochure.id == brochure_id)
            .values(generation_status="failed", generation_error=str(exc)[:2000])
        )
        await db.commit()
        raise
