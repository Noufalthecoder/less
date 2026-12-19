"""Rewrite proposals with deterministic validation; author approval required (blueprint §6.5)."""

from __future__ import annotations

import html
import re
import uuid
from typing import Any

from fastapi import APIRouter, status
from sqlalchemy import select

from less_api.auth import PrincipalDep
from less_api.db.models import RewriteProposal
from less_api.deps import DbDep, ServicesDep
from less_api.errors import ConflictError, NotFoundError, UpstreamError
from less_api.llm import ChatMessage, LLMError, Task
from less_api.modules.furrow.schemas import RewriteCreate, RewriteOut
from less_api.modules.studio.service import block_plain_text, get_draft_page
from less_api.validators import validate_preservation

router = APIRouter(prefix="/rewrites", tags=["furrow"])

_TAG = re.compile(r"<[^>]+>")


def _to_out(p: RewriteProposal) -> RewriteOut:
    return RewriteOut(
        id=p.id,
        brochure_id=p.brochure_id,
        page_id=p.page_id,
        block_id=p.block_id,
        original_text=p.original_text,
        proposed_text=p.proposed_text,
        status=p.status,
        validation=p.validation,
    )


async def _get(db: DbDep, org_id: uuid.UUID, rewrite_id: uuid.UUID) -> RewriteProposal:
    p = await db.scalar(
        select(RewriteProposal).where(
            RewriteProposal.id == rewrite_id, RewriteProposal.organisation_id == org_id
        )
    )
    if p is None:
        raise NotFoundError("Rewrite proposal not found")
    return p


@router.post("", response_model=RewriteOut, status_code=status.HTTP_201_CREATED)
async def create_rewrite(
    body: RewriteCreate, principal: PrincipalDep, db: DbDep, services: ServicesDep
) -> RewriteOut:
    page = await get_draft_page(db, principal.organisation_id, body.brochure_id, body.page_id)
    block = next((b for b in page.blocks if b.get("id") == body.block_id), None)
    if block is None:
        raise NotFoundError("Block not found")
    if block.get("type") != "text":
        raise ConflictError("Only text blocks can be rewritten")
    if block.get("locked"):
        raise ConflictError("Block is locked")
    original = block_plain_text(block)
    messages: list[ChatMessage] = [
        {
            "role": "system",
            "content": "Rewrite the passage to be clearer and shorter for a business reader. "
            "Keep every number, currency, date, name and commitment exactly. Do not add facts. "
            "Output only the rewritten passage.",
        },
        {
            "role": "user",
            "content": (f"Instruction: {body.instruction}\n\n" if body.instruction else "")
            + f"Passage:\n{original}",
        },
    ]
    try:
        result = await services.router.chat(
            Task.REWRITE, messages, org_id=principal.organisation_id
        )
    except LLMError as exc:
        raise UpstreamError("Rewrite model unavailable") from exc
    proposed = _TAG.sub("", result.text).strip()
    report = validate_preservation(original, proposed, body.protected_terms)
    proposal = RewriteProposal(
        organisation_id=principal.organisation_id,
        brochure_id=body.brochure_id,
        page_id=body.page_id,
        block_id=body.block_id,
        original_text=original,
        proposed_text=proposed,
        instruction=body.instruction,
        validation={**report.as_dict(), "protected_terms": body.protected_terms},
        status="proposed",
        created_by=principal.user_id,
    )
    db.add(proposal)
    await db.flush()
    return _to_out(proposal)


@router.post("/{rewrite_id}/validate", response_model=RewriteOut)
async def validate_rewrite(rewrite_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> RewriteOut:
    p = await _get(db, principal.organisation_id, rewrite_id)
    terms: list[str] = list(p.validation.get("protected_terms", []))
    report = validate_preservation(p.original_text, p.proposed_text, terms)
    p.validation = {**report.as_dict(), "protected_terms": terms}
    return _to_out(p)


@router.post("/{rewrite_id}/publish", response_model=RewriteOut)
async def publish_rewrite(rewrite_id: uuid.UUID, principal: PrincipalDep, db: DbDep) -> RewriteOut:
    """Author approval: apply the proposal to the draft block (unless locked or invalid)."""
    p = await _get(db, principal.organisation_id, rewrite_id)
    if p.status != "proposed":
        raise ConflictError(f"Proposal is {p.status}")
    if not p.validation.get("ok"):
        raise ConflictError("Proposal failed validation", details=p.validation.get("issues"))
    page = await get_draft_page(db, principal.organisation_id, p.brochure_id, p.page_id)
    blocks: list[dict[str, Any]] = [dict(b) for b in page.blocks]
    for b in blocks:
        if b.get("id") == p.block_id:
            if b.get("locked"):
                raise ConflictError("Block is locked")
            paras = [x.strip() for x in p.proposed_text.split("\n\n") if x.strip()]
            b["content"] = {"html": "".join(f"<p>{html.escape(x)}</p>" for x in paras)}
            break
    else:
        raise NotFoundError("Block no longer exists")
    page.blocks = blocks
    p.status = "applied"
    return _to_out(p)
