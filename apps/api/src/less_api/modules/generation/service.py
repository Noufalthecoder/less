"""Brochure generation (worker side): qwen2.5 JSON output into the Brochure/Page/Block schema.

- Pages are planned deterministically from the section tree (no LLM needed for that).
- Each page is generated from its own sections' chunks only, labelled C1..Cn so the model
  never has to copy UUIDs; labels are mapped back to source_chunk_ids.
- Every factual block must cite at least one chunk; uncited factual blocks are dropped.
- Pricing/date/legal blocks are locked.
- If the LLM fails for a page, a deterministic extractive page is produced instead.
- llama3.2 assigns stakeholder role tags.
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
    DocumentSection,
    SourceChunk,
)
from less_api.errors import ConflictError, NotFoundError
from less_api.llm import ChatMessage, LLMError, ModelRouter, Task
from less_api.logging import get_logger
from less_api.modules.generation.locking import should_lock
from less_api.modules.stakeholders.service import DEFAULT_PERSONAS
from less_api.modules.studio.service import block_plain_text
from less_api.schemas.contract import FACTUAL_BLOCK_TYPES, Block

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


GENERATE_SYSTEM = """You turn source passages into one page of a clear business brochure.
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


def finalize_blocks(generated: list[GeneratedBlock], labels: dict[str, str]) -> list[Block]:
    """Validate against the contract, map labels to chunk ids, drop uncited facts, apply locks."""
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
        block.locked = should_lock(block.model_dump(), block_plain_text(block.model_dump()))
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
    await db.execute(
        update(Brochure).where(Brochure.id == brochure_id).values(generation_status="running")
    )
    await db.commit()
    try:
        sections = list(
            (
                await db.scalars(
                    select(DocumentSection).where(
                        DocumentSection.document_version_id == draft.document_version_id
                    )
                )
            ).all()
        )
        chunks = list(
            (
                await db.scalars(
                    select(SourceChunk).where(
                        SourceChunk.document_version_id == draft.document_version_id
                    )
                )
            ).all()
        )
        plans = plan_pages(sections, chunks)
        pages: list[tuple[str, list[Block]]] = []
        for plan in plans:
            context, labels = _context(plan)
            messages: list[ChatMessage] = [
                {"role": "system", "content": GENERATE_SYSTEM},
                {"role": "user", "content": f"Page topic: {plan.title}\n\nPassages:\n{context}"},
            ]
            try:
                gen = await router.chat_json(Task.GENERATE, messages, GeneratedPage, org_id=org)
                blocks = finalize_blocks(gen.blocks, labels)
                title = gen.title.strip() or plan.title
                if not any(b.type in FACTUAL_BLOCK_TYPES for b in blocks):
                    raise LLMError("no cited factual blocks")
            except LLMError as exc:
                log.warning("page_generation_fallback", page=plan.title, error=str(exc))
                blocks, title = extractive_blocks(plan), plan.title
            pages.append((title[:300], blocks))

        tags = await _role_tags(router, [t for t, _ in pages], org) if pages else []
        await db.execute(delete(BrochurePage).where(BrochurePage.brochure_version_id == draft.id))
        for order, ((title, blocks), roles) in enumerate(zip(pages, tags, strict=True)):
            db.add(
                BrochurePage(
                    organisation_id=org,
                    brochure_version_id=draft.id,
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
    except Exception:
        await db.rollback()
        await db.execute(
            update(Brochure).where(Brochure.id == brochure_id).values(generation_status="failed")
        )
        await db.commit()
        raise
