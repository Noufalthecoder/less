"""Public, share-token scoped endpoints (no author auth). Rate-limited per IP and per link."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response, status

from less_api.deps import DbDep, PublicRateLimit, ServicesDep, client_ip, enforce_token_limit
from less_api.modules.reader import service
from less_api.schemas.contract import (
    FeedbackRequest,
    ReaderEventsRequest,
    ReaderSessionCreate,
    ReaderSessionCreated,
    ShareResponse,
)

share_router = APIRouter(prefix="/share", tags=["reader"], dependencies=[PublicRateLimit])
router = APIRouter(prefix="/reader", tags=["reader"], dependencies=[PublicRateLimit])


@share_router.get("/{token}", response_model=ShareResponse)
async def get_share(token: str, db: DbDep, services: ServicesDep) -> ShareResponse:
    await enforce_token_limit(services, f"share:{token}")
    return await service.share_payload(db, token)


@router.post("/sessions", response_model=ReaderSessionCreated, status_code=status.HTTP_201_CREATED)
async def create_session(
    body: ReaderSessionCreate, request: Request, db: DbDep, services: ServicesDep
) -> ReaderSessionCreated:
    await enforce_token_limit(services, f"share:{body.share_token}")
    fingerprint = f"{client_ip(request)}|{request.headers.get('user-agent', '')}"
    session = await service.create_session(db, body, fingerprint)
    return ReaderSessionCreated(session_id=session.id)


@router.post("/events", status_code=status.HTTP_204_NO_CONTENT)
async def record_events(body: ReaderEventsRequest, db: DbDep, services: ServicesDep) -> Response:
    await enforce_token_limit(services, f"session:{body.session_id}")
    await service.record_events(db, body)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/feedback", status_code=status.HTTP_204_NO_CONTENT)
async def record_feedback(body: FeedbackRequest, db: DbDep, services: ServicesDep) -> Response:
    await enforce_token_limit(services, f"session:{body.session_id}")
    await service.record_feedback(db, body)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
