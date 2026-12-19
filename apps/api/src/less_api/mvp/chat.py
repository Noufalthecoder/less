"""POST /chat: grounded answer streamed from Ollama as Server-Sent Events.

Events: meta -> token* -> citations -> done (or error)."""

from __future__ import annotations

import json
import re
import uuid
from collections import defaultdict, deque
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, Request
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field, ValidationError

from less_api.config import SUPPORTED_LANGUAGES
from less_api.mvp.documents import read_document_text
from less_api.mvp.state import MvpState, get_state

router = APIRouter(tags=["chat"])

DOC_CHAR_BUDGET = 6000
HISTORY_TURNS = 6

SYSTEM_PROMPT = """You are LESS., an assistant answering a reader's questions about a document.
Rules:
- Answer ONLY from the CONTEXT provided. Do not use outside knowledge.
- If the context does not contain the answer, say clearly: "The document does not specify this."
- Never invent numbers, prices, dates or names. Quote figures exactly as written in the context.
- Do not add scope, exclusions, conditions or explanations that the context does not state.
  Give the fact the context states, in its own terms, and stop.
- Be concise: 1-3 short sentences unless the reader asks for more."""

UNSUPPORTED_RE = re.compile(
    r"(does not|doesn't|do not|don't) (specify|mention|say|state|include information|contain)"
    r"|not (specified|mentioned|stated)|no information",
    re.IGNORECASE,
)

# conversation_id -> recent (role, content) messages; in-memory for the MVP.
_history: dict[str, deque[dict[str, str]]] = defaultdict(lambda: deque(maxlen=HISTORY_TURNS * 2))


class ChatRequest(BaseModel):
    session_id: str
    conversation_id: str | None = None
    page_id: str
    block_id: str | None = None
    selected_text: str | None = None
    question: str = Field(min_length=1, max_length=2000)
    language: str = "en"
    document_id: uuid.UUID | None = None


def _sse(event: str, data: object) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def build_context(state: MvpState, req: ChatRequest) -> str:
    parts: list[str] = []
    if req.selected_text and req.selected_text.strip():
        parts.append(req.selected_text.strip())
    if req.document_id is not None:
        doc_text = read_document_text(state, req.document_id)
        if doc_text:
            parts.append(doc_text[:DOC_CHAR_BUDGET])
    return "\n\n---\n\n".join(parts)


def build_messages(
    req: ChatRequest, context: str, history: list[dict[str, str]]
) -> list[dict[str, str]]:
    system = SYSTEM_PROMPT
    if req.language != "en":
        system += f"\n- Respond in {SUPPORTED_LANGUAGES.get(req.language, req.language)}."
    user = f"CONTEXT:\n{context or '(no context provided)'}\n\nQUESTION: {req.question}"
    return [{"role": "system", "content": system}, *history, {"role": "user", "content": user}]


def _quote(text: str, limit: int = 280) -> str:
    text = " ".join(text.split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


async def stream_chat(state: MvpState, req: ChatRequest) -> AsyncIterator[str]:
    conversation_id = req.conversation_id or str(uuid.uuid4())
    message_id = str(uuid.uuid4())
    yield _sse("meta", {"conversation_id": conversation_id, "message_id": message_id})

    context = build_context(state, req)
    history = list(_history[conversation_id])
    payload = {
        "model": state.settings.model_answer,
        "messages": build_messages(req, context, history),
        "stream": True,
        "options": {"temperature": 0.1, "num_ctx": state.settings.llm_num_ctx},
    }
    answer: list[str] = []
    try:
        async with state.http.stream(
            "POST", f"{state.settings.ollama_base_url}/api/chat", json=payload
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode(errors="replace")[:200]
                yield _sse("error", {"message": f"Model error {resp.status_code}: {body}"})
                return
            async for line in resp.aiter_lines():
                if not line.strip():
                    continue
                chunk = json.loads(line)
                if chunk.get("error"):
                    yield _sse("error", {"message": str(chunk["error"])})
                    return
                piece = chunk.get("message", {}).get("content", "")
                if piece:
                    answer.append(piece)
                    yield _sse("token", {"text": piece})
                if chunk.get("done"):
                    break
    except Exception as exc:
        yield _sse("error", {"message": f"Model unavailable: {exc.__class__.__name__}"})
        return

    full = "".join(answer).strip()
    unsupported = bool(UNSUPPORTED_RE.search(full))
    items = []
    if context:
        items.append(
            {
                "chunk_id": req.block_id or f"{req.page_id}:context",
                "document_id": str(req.document_id) if req.document_id else None,
                "page_number": None,
                "section": req.page_id,
                "quote": _quote(req.selected_text or context),
            }
        )
    yield _sse("citations", {"items": items})

    _history[conversation_id].append({"role": "user", "content": req.question})
    _history[conversation_id].append({"role": "assistant", "content": full})
    yield _sse("done", {"grounded": bool(context) and not unsupported, "unsupported": unsupported})


def _uuid(value: str | None) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value)) if value else None
    except ValueError:
        return None


async def _full_chat_if_reader_session(request: Request, req: ChatRequest) -> Response | None:
    """Route to the grounded reader chat when session_id names a real reader session.

    Arbitrary session ids (e.g. "sim_ses_x" from the web demo) keep the MVP behaviour."""
    sid, pid = _uuid(req.session_id), _uuid(req.page_id)
    services = getattr(request.app.state, "services", None)
    if sid is None or pid is None or services is None:
        return None
    from sqlalchemy import select

    from less_api.db.models import ReaderSession
    from less_api.modules.conversation.router import full_chat
    from less_api.schemas.contract import ChatRequest as ReaderChatRequest

    try:
        body = ReaderChatRequest(
            session_id=sid,
            conversation_id=_uuid(req.conversation_id),
            page_id=pid,
            block_id=req.block_id,
            selected_text=req.selected_text,
            question=req.question,
            language=req.language,  # type: ignore[arg-type]
        )
    except ValidationError:
        return None
    async with services.session_factory() as db:
        if await db.scalar(select(ReaderSession.id).where(ReaderSession.id == sid)) is None:
            return None
        response = await full_chat(body, db, services)
        await db.commit()
    return response


@router.post("/chat")
async def chat(
    req: ChatRequest, request: Request, state: MvpState = Depends(get_state)
) -> Response:
    full = await _full_chat_if_reader_session(request, req)
    if full is not None:
        return full
    return StreamingResponse(
        stream_chat(state, req),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
