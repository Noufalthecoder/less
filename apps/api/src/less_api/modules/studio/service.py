"""Brochure editing, versioning and publishing.

Versioning model: each brochure has exactly one editable `draft` brochure_version. Publishing
snapshots the draft into an immutable `published` version (with its own page rows) and bumps
the draft's version number. Share links always point at a published snapshot.
"""

from __future__ import annotations

import html
import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.db.models import Brochure, BrochurePage, BrochureVersion, ShareLink, SourceChunk
from less_api.errors import ConflictError, NotFoundError
from less_api.schemas.contract import FACTUAL_BLOCK_TYPES, Block, Page, PagePatch, Theme
from less_api.schemas.contract import Brochure as BrochureOut
from less_api.validators import check_script, unsupported_numbers

_TAG = re.compile(r"<[^>]+>")


def block_plain_text(block: dict[str, Any]) -> str:
    """Plain-text rendering of a block (for prompts, validators and rewrites)."""
    c: dict[str, Any] = block.get("content") or {}
    t = block.get("type")
    if t == "heading":
        return str(c.get("text", ""))
    if t == "text":
        raw = re.sub(r"</p>\s*<p>|<br\s*/?>", "\n\n", str(c.get("html", "")))
        return html.unescape(_TAG.sub("", raw)).strip()
    if t == "list":
        return "\n".join(f"- {i}" for i in c.get("items", []))
    if t == "table":
        lines = [c.get("caption") or "", " | ".join(c.get("columns", []))]
        lines += [" | ".join(map(str, r)) for r in c.get("rows", [])]
        return "\n".join(x for x in lines if x)
    if t == "callout":
        return f"{c.get('title', '')}: {c.get('body', '')}"
    if t == "metric":
        unit = f" {c['unit']}" if c.get("unit") else ""
        note = f" ({c['note']})" if c.get("note") else ""
        return f"{c.get('label', '')}: {c.get('value', '')}{unit}{note}"
    if t == "chart":
        data = ", ".join(f"{d.get('label')}: {d.get('value')}" for d in c.get("data", []))
        return f"{c.get('title', '')} — {data}"
    if t == "image":
        return str(c.get("caption") or c.get("alt") or "")
    return ""


def page_to_contract(page: BrochurePage) -> Page:
    return Page(
        id=page.id,
        title=page.title,
        order=page.order,
        role_tags=list(page.role_tags or []),
        blocks=[Block.model_validate(b) for b in page.blocks or []],
    )


async def get_brochure_row(db: AsyncSession, org_id: uuid.UUID, brochure_id: uuid.UUID) -> Brochure:
    b = await db.scalar(
        select(Brochure).where(Brochure.id == brochure_id, Brochure.organisation_id == org_id)
    )
    if b is None:
        raise NotFoundError("Brochure not found")
    return b


async def get_draft_version(db: AsyncSession, brochure_id: uuid.UUID) -> BrochureVersion:
    v = await db.scalar(
        select(BrochureVersion).where(
            BrochureVersion.brochure_id == brochure_id, BrochureVersion.status == "draft"
        )
    )
    if v is None:
        raise NotFoundError("Brochure draft not found")
    return v


async def list_pages(db: AsyncSession, version_id: uuid.UUID) -> list[BrochurePage]:
    return list(
        (
            await db.scalars(
                select(BrochurePage)
                .where(BrochurePage.brochure_version_id == version_id)
                .order_by(BrochurePage.order, BrochurePage.created_at)
            )
        ).all()
    )


def to_brochure_contract(
    brochure: Brochure, version: BrochureVersion, pages: list[BrochurePage], *, status: str
) -> BrochureOut:
    return BrochureOut(
        id=brochure.id,
        title=brochure.title,
        version=version.version,
        status=status,
        theme=Theme.model_validate(brochure.theme or {}),
        pages=[page_to_contract(p) for p in pages],
        # A published snapshot is complete even while the draft is being regenerated.
        generation_status="ready" if status == "published" else brochure.generation_status,
    )


async def get_brochure(
    db: AsyncSession, org_id: uuid.UUID, brochure_id: uuid.UUID, version: int | None = None
) -> BrochureOut:
    """The editable draft, or a published snapshot when `version` is given."""
    b = await get_brochure_row(db, org_id, brochure_id)
    if version is None:
        draft = await get_draft_version(db, b.id)
        # The draft is "published" only while it has no edits beyond the last snapshot;
        # we keep the brochure-level status for compatibility with the original contract.
        return to_brochure_contract(b, draft, await list_pages(db, draft.id), status=b.status)
    snap = await db.scalar(
        select(BrochureVersion).where(
            BrochureVersion.brochure_id == b.id,
            BrochureVersion.status == "published",
            BrochureVersion.version == version,
        )
    )
    if snap is None:
        raise NotFoundError(f"Published version {version} not found")
    return to_brochure_contract(b, snap, await list_pages(db, snap.id), status="published")


async def list_versions(db: AsyncSession, brochure_id: uuid.UUID) -> list[dict[str, Any]]:
    rows = (
        await db.execute(
            select(BrochureVersion, ShareLink.token)
            .outerjoin(ShareLink, ShareLink.brochure_version_id == BrochureVersion.id)
            .where(BrochureVersion.brochure_id == brochure_id)
            .order_by(BrochureVersion.version.desc(), BrochureVersion.status)
        )
    ).all()
    out: list[dict[str, Any]] = []
    for v, token in rows:
        out.append(
            {
                "id": v.id,
                "version": v.version,
                "status": v.status,
                "published_at": v.published_at,
                "created_at": v.created_at,
                "share_token": token,
            }
        )
    return out


async def check_blocks(
    db: AsyncSession, org_id: uuid.UUID, blocks: list[Block]
) -> list[dict[str, Any]]:
    """Validators on edited text: numbers must exist in the block's cited source chunks;
    English text must not contain stray foreign-script words. Warnings, not hard errors:
    the author decides (blueprint §8.4)."""
    ids = {uuid.UUID(c) for b in blocks for c in b.source_chunk_ids if _is_uuid(c)}
    texts: dict[str, str] = {}
    if ids:
        rows = await db.execute(
            select(SourceChunk.id, SourceChunk.text).where(
                SourceChunk.id.in_(ids), SourceChunk.organisation_id == org_id
            )
        )
        texts = {str(i): t for i, t in rows.all()}
    out: list[dict[str, Any]] = []
    for b in blocks:
        plain = block_plain_text(b.model_dump())
        issues: list[dict[str, str]] = []
        if b.type in FACTUAL_BLOCK_TYPES and b.source_chunk_ids:
            evidence = "\n".join(texts.get(c, "") for c in b.source_chunk_ids)
            for n in unsupported_numbers(plain, evidence):
                issues.append({"kind": "number_not_in_source", "detail": format(n, "f")})
        elif b.type in FACTUAL_BLOCK_TYPES and not b.source_chunk_ids and plain.strip():
            issues.append({"kind": "no_source", "detail": "factual block cites no source chunk"})
        script = check_script(plain, "en")
        issues += [{"kind": "foreign_script", "detail": w} for w in script.offending]
        if issues:
            out.append({"block_id": b.id, "issues": issues})
    return out


def _is_uuid(v: str) -> bool:
    try:
        uuid.UUID(str(v))
    except ValueError:
        return False
    return True


async def get_draft_page(
    db: AsyncSession, org_id: uuid.UUID, brochure_id: uuid.UUID, page_id: uuid.UUID
) -> BrochurePage:
    b = await get_brochure_row(db, org_id, brochure_id)
    draft = await get_draft_version(db, b.id)
    page = await db.scalar(
        select(BrochurePage).where(
            BrochurePage.id == page_id, BrochurePage.brochure_version_id == draft.id
        )
    )
    if page is None:
        raise NotFoundError("Page not found in the brochure draft")
    return page


def check_locked_blocks(existing: list[dict[str, Any]], incoming: list[Block]) -> list[str]:
    """Return ids of locked blocks that the incoming edit would remove or change.

    Locked blocks (pricing, dates, legal) must be submitted unchanged: same type, content,
    sources and lock flag.
    """
    new_by_id = {b.id: b for b in incoming}
    violations: list[str] = []
    for old in existing:
        if not old.get("locked"):
            continue
        new = new_by_id.get(str(old.get("id")))
        if new is None:
            violations.append(str(old.get("id")))
            continue
        old_norm = Block.model_validate(old)
        if (
            new.type != old_norm.type
            or new.content != old_norm.content
            or list(new.source_chunk_ids) != list(old_norm.source_chunk_ids)
            or not new.locked
        ):
            violations.append(new.id)
    return violations


async def patch_page(
    db: AsyncSession,
    org_id: uuid.UUID,
    brochure_id: uuid.UUID,
    page_id: uuid.UUID,
    patch: PagePatch,
) -> Page:
    page = await get_draft_page(db, org_id, brochure_id, page_id)
    if patch.blocks is not None:
        ids = [b.id for b in patch.blocks]
        if len(ids) != len(set(ids)):
            raise ConflictError("Duplicate block ids")
        locked = check_locked_blocks(page.blocks or [], patch.blocks)
        if locked:
            raise ConflictError(
                "Locked blocks cannot be edited or removed", details={"block_ids": locked}
            )
        page.blocks = [b.model_dump() for b in patch.blocks]
    if patch.title is not None:
        page.title = patch.title
    await db.flush()
    await db.refresh(page)
    return page_to_contract(page)


async def publish(
    db: AsyncSession, org_id: uuid.UUID, brochure_id: uuid.UUID, ttl_days: int
) -> tuple[str, int]:
    b = await get_brochure_row(db, org_id, brochure_id)
    if b.generation_status in ("pending", "running"):
        raise ConflictError("Brochure is still being generated")
    draft = await get_draft_version(db, b.id)
    pages = await list_pages(db, draft.id)
    if not pages:
        raise ConflictError("Brochure has no pages to publish (generation pending?)")
    snapshot = BrochureVersion(
        organisation_id=org_id,
        brochure_id=b.id,
        document_version_id=draft.document_version_id,
        version=draft.version,
        status="published",
        published_at=datetime.now(UTC),
    )
    db.add(snapshot)
    await db.flush()
    for p in pages:
        db.add(
            BrochurePage(
                organisation_id=org_id,
                brochure_version_id=snapshot.id,
                title=p.title,
                order=p.order,
                role_tags=list(p.role_tags or []),
                blocks=list(p.blocks or []),
            )
        )
    token = secrets.token_urlsafe(24)
    db.add(
        ShareLink(
            organisation_id=org_id,
            token=token,
            brochure_version_id=snapshot.id,
            expires_at=datetime.now(UTC) + timedelta(days=ttl_days) if ttl_days > 0 else None,
        )
    )
    draft.version = draft.version + 1
    b.status = "published"
    await db.flush()
    return token, snapshot.version
