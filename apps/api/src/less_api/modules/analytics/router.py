"""Author analytics (blueprint §6.4, §11): sessions, page attention, questions, help rate.

Signals are friction *signals*, not proof of confusion.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import case, func, select

from less_api.auth import PrincipalDep
from less_api.db.models import (
    BrochureVersion,
    Conversation,
    Feedback,
    LLMCall,
    Message,
    ReaderEvent,
    ReaderSession,
)
from less_api.deps import DbDep
from less_api.modules.studio.service import get_brochure_row

router = APIRouter(prefix="/analytics", tags=["analytics"])


class PageStats(BaseModel):
    page_id: uuid.UUID
    events: int
    questions: int


class AnalyticsOut(BaseModel):
    brochure_id: uuid.UUID
    sessions: int
    questions: int
    unsupported_answers: int
    feedback_helpful: int
    feedback_not_helpful: int
    feedback_unclear: int
    help_rate: float | None
    pages: list[PageStats]
    roles: dict[str, int]
    languages: dict[str, int]
    llm_cache_hit_rate: float | None


@router.get("/{brochure_id}", response_model=AnalyticsOut)
async def brochure_analytics(
    brochure_id: uuid.UUID, principal: PrincipalDep, db: DbDep
) -> AnalyticsOut:
    b = await get_brochure_row(db, principal.organisation_id, brochure_id)
    versions = select(BrochureVersion.id).where(BrochureVersion.brochure_id == b.id)
    sessions = select(ReaderSession.id).where(ReaderSession.brochure_version_id.in_(versions))

    n_sessions = await db.scalar(select(func.count()).select_from(sessions.subquery())) or 0
    msg_scope = (
        select(Message)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .where(Conversation.session_id.in_(sessions))
        .subquery()
    )
    q_row = (
        await db.execute(
            select(
                func.count().filter(msg_scope.c.role == "user"),
                func.count().filter(msg_scope.c.unsupported.is_(True)),
            )
        )
    ).one()
    fb = dict(
        (
            await db.execute(
                select(Feedback.rating, func.count())
                .where(Feedback.session_id.in_(sessions))
                .group_by(Feedback.rating)
            )
        ).all()
    )
    rated = sum(fb.values())
    ev = dict(
        (
            await db.execute(
                select(ReaderEvent.page_id, func.count())
                .where(ReaderEvent.session_id.in_(sessions), ReaderEvent.page_id.is_not(None))
                .group_by(ReaderEvent.page_id)
            )
        ).all()
    )
    qs = dict(
        (
            await db.execute(
                select(msg_scope.c.page_id, func.count())
                .where(msg_scope.c.role == "user", msg_scope.c.page_id.is_not(None))
                .group_by(msg_scope.c.page_id)
            )
        ).all()
    )
    roles = dict(
        (
            await db.execute(
                select(func.coalesce(ReaderSession.role, "unspecified"), func.count())
                .where(ReaderSession.id.in_(sessions))
                .group_by(func.coalesce(ReaderSession.role, "unspecified"))
            )
        ).all()
    )
    langs = dict(
        (
            await db.execute(
                select(ReaderSession.language, func.count())
                .where(ReaderSession.id.in_(sessions))
                .group_by(ReaderSession.language)
            )
        ).all()
    )
    cache = (
        await db.execute(
            select(func.count(), func.sum(case((LLMCall.cache_hit.is_(True), 1), else_=0))).where(
                LLMCall.organisation_id == principal.organisation_id, LLMCall.task == "answer"
            )
        )
    ).one()
    page_ids = set(ev) | set(qs)
    return AnalyticsOut(
        brochure_id=b.id,
        sessions=int(n_sessions),
        questions=int(q_row[0] or 0),
        unsupported_answers=int(q_row[1] or 0),
        feedback_helpful=int(fb.get("helpful", 0)),
        feedback_not_helpful=int(fb.get("not_helpful", 0)),
        feedback_unclear=int(fb.get("unclear", 0)),
        help_rate=(fb.get("helpful", 0) / rated) if rated else None,
        pages=[
            PageStats(page_id=p, events=int(ev.get(p, 0)), questions=int(qs.get(p, 0)))
            for p in page_ids
        ],
        roles={str(k): int(v) for k, v in roles.items()},
        languages={str(k): int(v) for k, v in langs.items()},
        llm_cache_hit_rate=(int(cache[1] or 0) / int(cache[0])) if cache[0] else None,
    )
