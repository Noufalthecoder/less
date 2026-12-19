"""Author analytics (blueprint §6.2, §6.4, §11).

Per published version: views, questions, unresolved, helpful rate, dwell, and per-page friction
*signals* (revisits, questions, unresolved answers, scroll reversals) next to the *source*
friction Furrow found in the chunks that page cites. Signals are not proof of confusion: a
reader may revisit a page because they are comparing options.

Aggregation runs over a handful of grouped queries and is folded in Python; at pilot scale
(thousands of events per brochure) this is milliseconds. Move to materialised views later.
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from datetime import datetime
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import case, func, select

from less_api.auth import PrincipalDep
from less_api.db.models import (
    BrochurePage,
    BrochureVersion,
    Conversation,
    Feedback,
    FrictionFinding,
    LLMCall,
    Message,
    ReaderEvent,
    ReaderSession,
)
from less_api.deps import DbDep
from less_api.modules.studio.service import get_brochure_row

router = APIRouter(prefix="/analytics", tags=["analytics"])

UNRESOLVED_RATINGS = ("not_helpful", "unclear")


class PageStats(BaseModel):
    page_id: uuid.UUID
    title: str | None = None
    order: int | None = None
    views: int = 0
    events: int = 0
    revisits: int = 0
    dwell_ms: int = 0
    avg_dwell_ms: int | None = None
    questions: int = 0
    unresolved: int = 0
    scroll_reversals: int = 0
    friction_signal: int = 0  # revisits + questions + 2*unresolved + scroll_reversals
    source_friction: int = 0  # Furrow findings in the chunks this page cites
    source_friction_high: int = 0


class VersionStats(BaseModel):
    brochure_version_id: uuid.UUID
    version: int
    published_at: datetime | None
    sessions: int = 0
    views: int = 0
    questions: int = 0
    unresolved: int = 0
    feedback_helpful: int = 0
    feedback_not_helpful: int = 0
    feedback_unclear: int = 0
    helpful_rate: float | None = None
    avg_dwell_ms_per_session: int | None = None
    pages: list[PageStats] = Field(default_factory=list)


class RoleStats(BaseModel):
    role: str
    sessions: int = 0
    views: int = 0
    questions: int = 0
    unresolved: int = 0
    dwell_ms: int = 0
    avg_dwell_ms_per_session: int | None = None
    top_pages: list[uuid.UUID] = Field(default_factory=list)


class AnalyticsOut(BaseModel):
    brochure_id: uuid.UUID
    title: str
    role: str | None
    sessions: int
    views: int
    questions: int
    unsupported_answers: int
    unresolved: int
    feedback_helpful: int
    feedback_not_helpful: int
    feedback_unclear: int
    help_rate: float | None
    versions: list[VersionStats]
    role_engagement: list[RoleStats]
    roles: dict[str, int]  # sessions per role (kept from the first contract)
    languages: dict[str, int]
    llm_cache_hit_rate: float | None


def _dwell(data: dict[str, Any] | None) -> int:
    try:
        return max(0, min(int((data or {}).get("ms", 0)), 30 * 60 * 1000))
    except (TypeError, ValueError):
        return 0


@router.get("/{brochure_id}", response_model=AnalyticsOut)
async def brochure_analytics(
    brochure_id: uuid.UUID, principal: PrincipalDep, db: DbDep
) -> AnalyticsOut:
    b = await get_brochure_row(db, principal.organisation_id, brochure_id)
    versions = (
        await db.scalars(
            select(BrochureVersion)
            .where(BrochureVersion.brochure_id == b.id, BrochureVersion.status == "published")
            .order_by(BrochureVersion.version)
        )
    ).all()
    vids = [v.id for v in versions]
    pages = (
        (
            await db.scalars(select(BrochurePage).where(BrochurePage.brochure_version_id.in_(vids)))
        ).all()
        if vids
        else []
    )
    sessions = (
        (
            await db.execute(
                select(
                    ReaderSession.id,
                    ReaderSession.brochure_version_id,
                    ReaderSession.role,
                    ReaderSession.language,
                ).where(ReaderSession.brochure_version_id.in_(vids))
            )
        ).all()
        if vids
        else []
    )
    sid_version = {s.id: s.brochure_version_id for s in sessions}
    sid_role = {s.id: s.role or "unspecified" for s in sessions}
    sids = list(sid_version)

    events = (
        (
            await db.execute(
                select(
                    ReaderEvent.session_id, ReaderEvent.type, ReaderEvent.page_id, ReaderEvent.data
                ).where(ReaderEvent.session_id.in_(sids))
            )
        ).all()
        if sids
        else []
    )
    messages = (
        (
            await db.execute(
                select(
                    Conversation.session_id,
                    Message.id,
                    Message.role,
                    Message.page_id,
                    Message.unsupported,
                    Message.grounded,
                )
                .join(Conversation, Conversation.id == Message.conversation_id)
                .where(Conversation.session_id.in_(sids))
            )
        ).all()
        if sids
        else []
    )
    feedback = (
        (
            await db.execute(
                select(Feedback.session_id, Feedback.message_id, Feedback.rating).where(
                    Feedback.session_id.in_(sids)
                )
            )
        ).all()
        if sids
        else []
    )

    # Source friction per cited chunk (the document versions these brochure versions came from).
    dv_ids = {v.document_version_id for v in versions if v.document_version_id}
    findings = (
        (
            await db.execute(
                select(FrictionFinding.chunk_id, FrictionFinding.severity).where(
                    FrictionFinding.document_version_id.in_(dv_ids),
                    FrictionFinding.chunk_id.is_not(None),
                )
            )
        ).all()
        if dv_ids
        else []
    )
    chunk_friction: dict[str, list[int]] = defaultdict(list)
    for chunk_id, sev in findings:
        chunk_friction[str(chunk_id)].append(int(sev))

    page_stats: dict[uuid.UUID, PageStats] = {}
    page_version: dict[uuid.UUID, uuid.UUID] = {}
    for p in pages:
        cited = {c for blk in p.blocks or [] for c in blk.get("source_chunk_ids", [])}
        sevs = [s for c in cited for s in chunk_friction.get(str(c), [])]
        page_stats[p.id] = PageStats(
            page_id=p.id,
            title=p.title,
            order=p.order,
            source_friction=len(sevs),
            source_friction_high=sum(1 for s in sevs if s >= 3),
        )
        page_version[p.id] = p.brochure_version_id

    vstats = {
        v.id: VersionStats(brochure_version_id=v.id, version=v.version, published_at=v.published_at)
        for v in versions
    }
    rstats: dict[str, RoleStats] = {}
    role_page_views: dict[str, dict[uuid.UUID, int]] = defaultdict(lambda: defaultdict(int))
    session_dwell: dict[uuid.UUID, int] = defaultdict(int)
    views_per_session_page: dict[tuple[uuid.UUID, uuid.UUID], int] = defaultdict(int)
    for s in sessions:
        vstats[s.brochure_version_id].sessions += 1
        rs = rstats.setdefault(sid_role[s.id], RoleStats(role=sid_role[s.id]))
        rs.sessions += 1

    for session_id, etype, page_id, data in events:
        v = vstats[sid_version[session_id]]
        rs = rstats[sid_role[session_id]]
        ps = page_stats.get(page_id) if page_id else None
        if ps is not None:
            ps.events += 1
        if etype == "page_view":
            v.views += 1
            rs.views += 1
            if ps is not None and page_id is not None:
                ps.views += 1
                views_per_session_page[(session_id, page_id)] += 1
                role_page_views[rs.role][page_id] += 1
        elif etype == "dwell":
            ms = _dwell(data)
            session_dwell[session_id] += ms
            rs.dwell_ms += ms
            if ps is not None:
                ps.dwell_ms += ms
        elif etype == "revisit" and ps is not None:
            ps.revisits += 1
        elif etype == "scroll_reversal" and ps is not None:
            ps.scroll_reversals += 1
    for (_sid, page_id), n in views_per_session_page.items():
        if n > 1:
            page_stats[page_id].revisits += n - 1

    unresolved_msgs: set[uuid.UUID] = set()
    for session_id, mid, mrole, page_id, unsupported, grounded in messages:
        v = vstats[sid_version[session_id]]
        rs = rstats[sid_role[session_id]]
        ps = page_stats.get(page_id) if page_id else None
        if mrole == "user":
            v.questions += 1
            rs.questions += 1
            if ps is not None:
                ps.questions += 1
        elif mrole == "assistant" and (unsupported or grounded is False):
            unresolved_msgs.add(mid)
            v.unresolved += 1
            rs.unresolved += 1
            if ps is not None:
                ps.unresolved += 1
    msg_page = {m[1]: m[3] for m in messages}
    for session_id, mid, rating in feedback:
        v = vstats[sid_version[session_id]]
        if rating == "helpful":
            v.feedback_helpful += 1
        elif rating == "not_helpful":
            v.feedback_not_helpful += 1
        elif rating == "unclear":
            v.feedback_unclear += 1
        if rating in UNRESOLVED_RATINGS and mid not in unresolved_msgs:
            unresolved_msgs.add(mid)
            v.unresolved += 1
            rstats[sid_role[session_id]].unresolved += 1
            ps = page_stats.get(msg_page.get(mid))  # type: ignore[arg-type]
            if ps is not None:
                ps.unresolved += 1

    for ps in page_stats.values():
        ps.friction_signal = ps.revisits + ps.questions + 2 * ps.unresolved + ps.scroll_reversals
        ps.avg_dwell_ms = ps.dwell_ms // ps.views if ps.views else None
    for v in vstats.values():
        rated = v.feedback_helpful + v.feedback_not_helpful + v.feedback_unclear
        v.helpful_rate = round(v.feedback_helpful / rated, 3) if rated else None
        dwell = sum(
            ms for sid, ms in session_dwell.items() if sid_version[sid] == v.brochure_version_id
        )
        v.avg_dwell_ms_per_session = dwell // v.sessions if v.sessions else None
        v.pages = sorted(
            (ps for pid, ps in page_stats.items() if page_version[pid] == v.brochure_version_id),
            key=lambda p: p.order or 0,
        )
    for rs in rstats.values():
        rs.avg_dwell_ms_per_session = rs.dwell_ms // rs.sessions if rs.sessions else None
        top = sorted(role_page_views[rs.role].items(), key=lambda kv: -kv[1])[:3]
        rs.top_pages = [pid for pid, _ in top]

    cache = (
        await db.execute(
            select(func.count(), func.sum(case((LLMCall.cache_hit.is_(True), 1), else_=0))).where(
                LLMCall.organisation_id == principal.organisation_id, LLMCall.task == "answer"
            )
        )
    ).one()
    vs = list(vstats.values())
    fb_h = sum(v.feedback_helpful for v in vs)
    fb_n = sum(v.feedback_not_helpful for v in vs)
    fb_u = sum(v.feedback_unclear for v in vs)
    langs: dict[str, int] = defaultdict(int)
    for s in sessions:
        langs[s.language] += 1
    return AnalyticsOut(
        brochure_id=b.id,
        title=b.title,
        role=b.role,
        sessions=len(sessions),
        views=sum(v.views for v in vs),
        questions=sum(v.questions for v in vs),
        unsupported_answers=sum(1 for m in messages if m[2] == "assistant" and m[4]),
        unresolved=sum(v.unresolved for v in vs),
        feedback_helpful=fb_h,
        feedback_not_helpful=fb_n,
        feedback_unclear=fb_u,
        help_rate=round(fb_h / (fb_h + fb_n + fb_u), 3) if (fb_h + fb_n + fb_u) else None,
        versions=vs,
        role_engagement=sorted(rstats.values(), key=lambda r: -r.sessions),
        roles={r.role: r.sessions for r in rstats.values()},
        languages=dict(langs),
        llm_cache_hit_rate=(int(cache[1] or 0) / int(cache[0])) if cache[0] else None,
    )
