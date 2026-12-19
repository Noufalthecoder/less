"""Voice I/O for readers: STT/TTS via ml-service (whisper.cpp, Kokoro / Indic Parler-TTS).

Voice reuses the same session and chat pipeline as text (blueprint §14.1 D): the client
transcribes here, then calls POST /chat with the text, then optionally /voice/speak.
"""

from __future__ import annotations

import uuid
from typing import Literal

import httpx
from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from less_api.deps import DbDep, PublicRateLimit, ServicesDep, enforce_token_limit
from less_api.errors import AppError, UpstreamError
from less_api.modules.reader.service import get_session
from less_api.schemas.contract import Language

router = APIRouter(prefix="/voice", tags=["voice"], dependencies=[PublicRateLimit])

MAX_AUDIO_BYTES = 15 * 1024 * 1024


class TranscribeOut(BaseModel):
    text: str
    language: str | None


class SpeakIn(BaseModel):
    session_id: uuid.UUID
    text: str = Field(min_length=1, max_length=2000)
    language: Language = "en"
    # Delivery style, chosen by the client from the reader's stakeholder role
    # (CEO = professional, PM = conversational, developer = technical).
    style: Literal["professional", "conversational", "technical"] = "professional"


@router.post("/transcribe", response_model=TranscribeOut)
async def transcribe(
    db: DbDep,
    services: ServicesDep,
    session_id: uuid.UUID = Form(...),
    language: Language | None = Form(default=None),
    file: UploadFile = File(...),
) -> TranscribeOut:
    await get_session(db, session_id)
    await enforce_token_limit(services, f"voice:{session_id}")
    audio = await file.read(MAX_AUDIO_BYTES + 1)
    if len(audio) > MAX_AUDIO_BYTES:
        raise AppError("Audio too large")
    try:
        result = await services.ml.stt(
            file.filename or "audio.webm", audio, file.content_type or "audio/webm", language
        )
    except httpx.HTTPError as exc:
        raise UpstreamError("Speech recognition unavailable") from exc
    return TranscribeOut(text=result.text, language=result.language)


@router.post("/speak", response_class=Response, responses={200: {"content": {"audio/wav": {}}}})
async def speak(body: SpeakIn, db: DbDep, services: ServicesDep) -> Response:
    await get_session(db, body.session_id)
    await enforce_token_limit(services, f"voice:{body.session_id}")
    try:
        audio = await services.ml.tts(body.text, body.language, body.style)
    except httpx.HTTPError as exc:
        raise UpstreamError("Speech synthesis unavailable") from exc
    return Response(content=audio, media_type="audio/wav")
