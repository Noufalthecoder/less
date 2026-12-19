"""Contextual chat orchestration (blueprint §9.4, §14.2):

load session -> element context -> hybrid retrieval (+rerank) -> qwen2.5 streamed answer with a
strict grounding prompt -> citations -> translation path when language != en -> done.
"""

from __future__ import annotations

import json
import re
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.cache import answer_cache_key
from less_api.db.models import Brochure, BrochurePage, BrochureVersion, Conversation, Message
from less_api.errors import NotFoundError
from less_api.llm import Task
from less_api.llm.recorder import CallRecord
from less_api.logging import get_logger
from less_api.modules.conversation.prompts import NOT_SPECIFIED, answer_messages
from less_api.modules.reader.service import get_session
from less_api.modules.studio.service import block_plain_text
from less_api.retrieval.hybrid import EvidenceChunk
from less_api.schemas.contract import ChatRequest, Citation
from less_api.services import Services
from less_api.validators import unsupported_numbers

UNSUPPORTED_RE = re.compile(
    r"(does not|doesn't|do not|don't) (specify|mention|say|state|include information|contain)"
    r"|not (specified|mentioned|stated)|no information",
    re.IGNORECASE,
)

log = get_logger(__name__)

# [1], [1, 3], [1-3], [1–3]
_MARKER = re.compile(r"\[(\d{1,2}(?:\s*[,\-–]\s*\d{1,2})*)\]")


def marker_indices(text: str) -> list[int]:
    """Evidence numbers referenced by [n] markers, expanding lists and ranges."""
    out: list[int] = []
    for group in _MARKER.findall(text):
        for part in group.split(","):
            bounds = [int(x) for x in re.split(r"[-–]", part.strip()) if x.strip()]
            lo, hi = min(bounds), max(bounds)
            out.extend(range(lo, min(hi, lo + 20) + 1))
    return out


MAX_ELEMENT_CHUNKS = 8


def sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"


@dataclass(slots=True)
class ChatContext:
    organisation_id: uuid.UUID
    session_id: uuid.UUID
    brochure_version_id: uuid.UUID
    document_version_id: uuid.UUID | None
    conversation_id: uuid.UUID
    assistant_message_id: uuid.UUID
    page_id: uuid.UUID
    page_title: str
    block_id: str | None
    element_text: str | None
    element_chunk_ids: list[str]
    protected_terms: list[str] = field(default_factory=list)
    history: list[tuple[str, str]] = field(default_factory=list)


@dataclass(slots=True)
class Assessment:
    citations: list[Citation]
    grounded: bool
    unsupported: bool


def assess_answer(
    answer_en: str, evidence: list[EvidenceChunk], extra_context: str = ""
) -> Assessment:
    """Citations from [n] markers; grounded = cited (or an explicit 'not specified') and no
    number in the answer that is absent from the evidence."""
    unsupported = NOT_SPECIFIED.lower().rstrip(".") in answer_en.lower() or bool(
        UNSUPPORTED_RE.search(answer_en)
    )
    # A "not specified" answer cites nothing, even if the model pointed at all the evidence.
    idx = [] if unsupported else marker_indices(answer_en)
    cited = [evidence[i - 1] for i in dict.fromkeys(idx) if 1 <= i <= len(evidence)]
    evidence_text = "\n".join(e.text for e in evidence) + "\n" + extra_context
    bad_numbers = unsupported_numbers(_MARKER.sub("", answer_en), evidence_text)
    grounded = (bool(cited) or unsupported) and not bad_numbers
    citations = [
        Citation(
            chunk_id=e.id,
            document_id=e.document_id,
            page_number=e.page_number,
            section=e.section,
            quote=e.text[:280],
        )
        for e in cited
    ]
    return Assessment(citations=citations, grounded=grounded, unsupported=unsupported)


async def prepare_chat(db: AsyncSession, body: ChatRequest) -> ChatContext:
    """Validate session/page/block/conversation and persist the user's message."""
    session = await get_session(db, body.session_id)
    page = await db.scalar(
        select(BrochurePage).where(
            BrochurePage.id == body.page_id,
            BrochurePage.brochure_version_id == session.brochure_version_id,
        )
    )
    if page is None:
        raise NotFoundError("Page not found in this brochure")
    block: dict[str, Any] | None = None
    if body.block_id:
        block = next((b for b in page.blocks or [] if b.get("id") == body.block_id), None)
        if block is None:
            raise NotFoundError("Block not found on this page")
    if block is not None:
        chunk_ids = [str(x) for x in block.get("source_chunk_ids", [])]
    else:
        chunk_ids = [str(x) for b in page.blocks or [] for x in b.get("source_chunk_ids", [])]
    chunk_ids = list(dict.fromkeys(chunk_ids))[:MAX_ELEMENT_CHUNKS]

    row = (
        await db.execute(
            select(BrochureVersion.document_version_id, Brochure.settings)
            .join(Brochure, Brochure.id == BrochureVersion.brochure_id)
            .where(BrochureVersion.id == session.brochure_version_id)
        )
    ).one()

    if body.conversation_id is not None:
        conversation = await db.scalar(
            select(Conversation).where(
                Conversation.id == body.conversation_id, Conversation.session_id == session.id
            )
        )
        if conversation is None:
            raise NotFoundError("Conversation not found in this session")
    else:
        conversation = Conversation(organisation_id=session.organisation_id, session_id=session.id)
        db.add(conversation)
        await db.flush()

    recent = list(
        (
            await db.scalars(
                select(Message)
                .where(Message.conversation_id == conversation.id)
                .order_by(Message.created_at.desc())
                .limit(4)
            )
        ).all()
    )
    history = [(m.role, m.content_en or m.content) for m in reversed(recent)]

    db.add(
        Message(
            organisation_id=session.organisation_id,
            conversation_id=conversation.id,
            role="user",
            content=body.question,
            language=body.language,
            page_id=page.id,
            block_id=body.block_id,
            selected_text=body.selected_text,
        )
    )
    await db.flush()
    settings: dict[str, Any] = row.settings or {}
    terms = settings.get("protected_terms")
    return ChatContext(
        organisation_id=session.organisation_id,
        session_id=session.id,
        brochure_version_id=session.brochure_version_id,
        document_version_id=row.document_version_id,
        conversation_id=conversation.id,
        assistant_message_id=uuid.uuid4(),
        page_id=page.id,
        page_title=page.title,
        block_id=body.block_id,
        element_text=block_plain_text(block) if block is not None else None,
        element_chunk_ids=chunk_ids,
        protected_terms=[str(t) for t in terms] if isinstance(terms, list) else [],
        history=history,
    )


async def _persist_answer(
    services: Services,
    ctx: ChatContext,
    *,
    content: str,
    content_en: str,
    language: str,
    assessment: Assessment,
    translation_fallback: bool,
    cache_hit: bool,
) -> None:
    async with services.session_factory() as db:
        db.add(
            Message(
                id=ctx.assistant_message_id,
                organisation_id=ctx.organisation_id,
                conversation_id=ctx.conversation_id,
                role="assistant",
                content=content,
                content_en=content_en,
                language=language,
                page_id=ctx.page_id,
                block_id=ctx.block_id,
                citations=[c.model_dump() for c in assessment.citations],
                grounded=assessment.grounded,
                unsupported=assessment.unsupported,
                translation_fallback=translation_fallback,
                cache_hit=cache_hit,
            )
        )
        await db.commit()


def _chunks_for_display(text: str) -> list[str]:
    """Split a finished (validated) answer into sentence-sized token events."""
    parts = re.split(r"(?<=[.!?।])(\s+)", text)
    out: list[str] = []
    for p in parts:
        if out and p.isspace():
            out[-1] += p
        elif p:
            out.append(p)
    return out or [text]


async def stream_chat(
    services: Services, ctx: ChatContext, body: ChatRequest
) -> AsyncIterator[str]:
    yield sse(
        "meta",
        {"conversation_id": str(ctx.conversation_id), "message_id": str(ctx.assistant_message_id)},
    )
    org = ctx.organisation_id
    try:
        question_en = await services.translator.to_english(body.question, body.language, org_id=org)
        key = answer_cache_key(
            str(ctx.document_version_id),
            f"bv:{ctx.brochure_version_id}",
            ctx.block_id or str(ctx.page_id),
            f"{question_en}\x1f{body.selected_text or ''}",
            body.language,
        )
        cached = None if ctx.history else await services.cache.get_json(key)
        if cached:
            await services.router.recorder.record(
                CallRecord(
                    task=Task.ANSWER.value,
                    model=services.router.model_for(Task.ANSWER),
                    latency_ms=0,
                    cache_hit=True,
                    organisation_id=org,
                )
            )
            for piece in _chunks_for_display(cached["text"]):
                yield sse("token", {"text": piece})
            assessment = Assessment(
                [Citation.model_validate(c) for c in cached["citations"]],
                bool(cached["grounded"]),
                bool(cached["unsupported"]),
            )
            yield sse("citations", {"items": [c.model_dump() for c in assessment.citations]})
            await _persist_answer(
                services,
                ctx,
                content=cached["text"],
                content_en=cached["text_en"],
                language=cached["language"],
                assessment=assessment,
                translation_fallback=bool(cached["translation_fallback"]),
                cache_hit=True,
            )
            yield sse(
                "done",
                {
                    "grounded": assessment.grounded,
                    "unsupported": assessment.unsupported,
                    "translation_fallback": bool(cached["translation_fallback"]),
                },
            )
            return

        query = " ".join(x for x in (question_en, body.selected_text or "") if x)
        async with services.session_factory() as db:
            evidence = await services.retriever.element_context(
                db,
                org_id=org,
                document_version_id=ctx.document_version_id,
                element_chunk_ids=ctx.element_chunk_ids,
                query=query,
            )
        if not evidence and not ctx.element_text and not body.selected_text:
            # Nothing retrieved: say so instead of letting the model guess (§5.3).
            yield sse("token", {"text": NOT_SPECIFIED})
            assessment = Assessment(citations=[], grounded=True, unsupported=True)
            yield sse("citations", {"items": []})
            await _persist_answer(
                services, ctx, content=NOT_SPECIFIED, content_en=NOT_SPECIFIED,
                language="en", assessment=assessment, translation_fallback=False,
                cache_hit=False,
            )  # fmt: skip
            yield sse(
                "done", {"grounded": True, "unsupported": True, "translation_fallback": False}
            )
            return
        messages = answer_messages(
            question_en=question_en,
            evidence=evidence,
            element_text=ctx.element_text,
            selected_text=body.selected_text,
            page_title=ctx.page_title,
            history=ctx.history,
        )

        if body.language == "en":
            parts: list[str] = []
            async for delta in services.router.stream_chat(Task.ANSWER, messages, org_id=org):
                parts.append(delta)
                yield sse("token", {"text": delta})
            answer_en = "".join(parts).strip()
            shown, shown_lang, fallback = answer_en, "en", False
        else:
            # Never stream an unverified translation: reason in English, translate, validate.
            result = await services.router.chat(Task.ANSWER, messages, org_id=org)
            answer_en = result.text.strip()
            tr = await services.translator.translate_answer(
                answer_en, body.language, protected_terms=ctx.protected_terms, org_id=org
            )
            shown, shown_lang, fallback = tr.text, tr.language, tr.fallback
            for piece in _chunks_for_display(shown):
                yield sse("token", {"text": piece})

        assessment = assess_answer(
            answer_en,
            evidence,
            extra_context=f"{ctx.element_text or ''}\n{body.selected_text or ''}",
        )
        yield sse("citations", {"items": [c.model_dump() for c in assessment.citations]})
        await _persist_answer(
            services,
            ctx,
            content=shown,
            content_en=answer_en,
            language=shown_lang,
            assessment=assessment,
            translation_fallback=fallback,
            cache_hit=False,
        )
        if assessment.grounded and answer_en:
            await services.cache.set_json(
                key,
                {
                    "text": shown,
                    "text_en": answer_en,
                    "language": shown_lang,
                    "citations": [c.model_dump() for c in assessment.citations],
                    "grounded": assessment.grounded,
                    "unsupported": assessment.unsupported,
                    "translation_fallback": fallback,
                },
                services.settings.answer_cache_ttl_s,
            )
        yield sse(
            "done",
            {
                "grounded": assessment.grounded,
                "unsupported": assessment.unsupported,
                "translation_fallback": fallback,
            },
        )
    except Exception as exc:
        log.exception("chat_failed", conversation_id=str(ctx.conversation_id))
        yield sse(
            "error",
            {
                "message": "The assistant is unavailable right now. Please try again."
                if not isinstance(exc, NotFoundError)
                else exc.message
            },
        )
