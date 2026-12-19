"""Public reader side: share links, reader sessions, events, feedback (blueprint §9)."""

from __future__ import annotations

import hashlib
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.config import SUPPORTED_LANGUAGES
from less_api.db.models import (
    Brochure,
    BrochureVersion,
    Conversation,
    Feedback,
    Message,
    ReaderEvent,
    ReaderSession,
    ShareLink,
)
from less_api.errors import GoneError, NotFoundError
from less_api.modules.stakeholders.service import priorities_for, roles_for
from less_api.modules.studio.service import list_pages, to_brochure_contract
from less_api.schemas.contract import (
    FeedbackRequest,
    LanguageOption,
    ReaderEventsRequest,
    ReaderSessionCreate,
    ShareResponse,
)


async def resolve_share(
    db: AsyncSession, token: str
) -> tuple[ShareLink, BrochureVersion, Brochure]:
    row = (
        await db.execute(
            select(ShareLink, BrochureVersion, Brochure)
            .join(BrochureVersion, BrochureVersion.id == ShareLink.brochure_version_id)
            .join(Brochure, Brochure.id == BrochureVersion.brochure_id)
            .where(ShareLink.token == token)
        )
    ).first()
    if row is None:
        raise NotFoundError("Share link not found")
    link, version, brochure = row.tuple()
    if link.revoked_at is not None:
        raise GoneError("Share link has been revoked")
    if link.expires_at is not None and link.expires_at < datetime.now(UTC):
        raise GoneError("Share link has expired")
    return link, version, brochure


async def share_payload(db: AsyncSession, token: str) -> ShareResponse:
    _link, version, brochure = await resolve_share(db, token)
    pages = await list_pages(db, version.id)
    settings = brochure.settings or {}
    return ShareResponse(
        brochure=to_brochure_contract(brochure, version, pages, status="published"),
        roles=roles_for(settings),
        priorities=priorities_for(settings),
        languages=[LanguageOption(code=c, name=n) for c, n in SUPPORTED_LANGUAGES.items()],
    )


async def create_session(
    db: AsyncSession, body: ReaderSessionCreate, client_fingerprint: str
) -> ReaderSession:
    link, version, _ = await resolve_share(db, body.share_token)
    session = ReaderSession(
        organisation_id=link.organisation_id,
        share_link_id=link.id,
        brochure_version_id=version.id,
        role=body.role,
        priorities=body.priorities or [],
        language=body.language,
        client_hash=hashlib.sha256(client_fingerprint.encode()).hexdigest(),
        last_seen_at=datetime.now(UTC),
    )
    db.add(session)
    await db.flush()
    return session


async def get_session(db: AsyncSession, session_id: uuid.UUID) -> ReaderSession:
    """Load a reader session and make sure its share link is still valid."""
    row = (
        await db.execute(
            select(ReaderSession, ShareLink)
            .join(ShareLink, ShareLink.id == ReaderSession.share_link_id)
            .where(ReaderSession.id == session_id)
        )
    ).first()
    if row is None:
        raise NotFoundError("Reader session not found")
    session, link = row.tuple()
    if link.revoked_at is not None or (
        link.expires_at is not None and link.expires_at < datetime.now(UTC)
    ):
        raise GoneError("Share link is no longer valid")
    return session


async def record_events(db: AsyncSession, body: ReaderEventsRequest) -> int:
    session = await get_session(db, body.session_id)
    for e in body.events:
        db.add(
            ReaderEvent(
                organisation_id=session.organisation_id,
                session_id=session.id,
                type=e.type,
                page_id=e.page_id,
                block_id=e.block_id,
                ts=e.ts,
                data=e.data or {},
            )
        )
    session.last_seen_at = datetime.now(UTC)
    await db.flush()
    return len(body.events)


async def record_feedback(db: AsyncSession, body: FeedbackRequest) -> None:
    session = await get_session(db, body.session_id)
    owned = await db.scalar(
        select(Message.id)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .where(Message.id == body.message_id, Conversation.session_id == session.id)
    )
    if owned is None:
        raise NotFoundError("Message not found in this session")
    stmt = insert(Feedback).values(
        organisation_id=session.organisation_id,
        session_id=session.id,
        message_id=body.message_id,
        rating=body.rating,
        comment=body.comment,
    )
    await db.execute(
        stmt.on_conflict_do_update(
            constraint="uq_feedback_session_msg",
            set_={"rating": stmt.excluded.rating, "comment": stmt.excluded.comment},
        )
    )
