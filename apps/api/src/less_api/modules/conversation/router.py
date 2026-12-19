from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from less_api.deps import DbDep, PublicRateLimit, ServicesDep, enforce_token_limit
from less_api.modules.conversation.service import prepare_chat, stream_chat
from less_api.schemas.contract import ChatRequest

router = APIRouter(prefix="/reader", tags=["conversation"], dependencies=[PublicRateLimit])


@router.post(
    "/chat",
    response_class=StreamingResponse,
    responses={200: {"content": {"text/event-stream": {}}}},
)
async def chat(body: ChatRequest, db: DbDep, services: ServicesDep) -> StreamingResponse:
    """Grounded chat over a published brochure (reader session required).

    Server-sent events: meta, token*, citations, done | error. `POST /chat` routes here too
    when its session_id is a reader-session UUID.
    """
    return await full_chat(body, db, services)


async def full_chat(body: ChatRequest, db: DbDep, services: ServicesDep) -> StreamingResponse:
    await enforce_token_limit(services, f"chat:{body.session_id}")
    ctx = await prepare_chat(db, body)
    await db.commit()  # persist conversation + user message before streaming starts
    return StreamingResponse(
        stream_chat(services, ctx, body),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
