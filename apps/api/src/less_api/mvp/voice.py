"""Voice for the MVP: POST /voice/transcribe and /voice/speak, proxied to the native ML service.

Same contract as modules/voice (mic -> transcribe -> /chat -> speak) but without the reader-session
lookup and Valkey rate limit of the full backend, which are paused in MVP mode.
"""

from __future__ import annotations

from typing import Literal

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from less_api.mvp.state import MvpState, get_state

router = APIRouter(prefix="/voice", tags=["voice"])

MAX_AUDIO_BYTES = 15 * 1024 * 1024
Language = Literal["en", "ml", "ta", "hi"]
Style = Literal["professional", "conversational", "technical"]


class TranscribeOut(BaseModel):
    text: str
    language: str | None = None


class SpeakIn(BaseModel):
    session_id: str = Field(min_length=1, max_length=200)
    text: str = Field(min_length=1, max_length=2000)
    language: Language = "en"
    style: Style = "professional"


def _upstream(exc: Exception, what: str) -> HTTPException:
    if isinstance(exc, httpx.HTTPStatusError):
        try:
            detail = exc.response.json().get("detail") or exc.response.text
        except ValueError:
            detail = exc.response.text
        return HTTPException(status_code=502, detail=f"{what} failed: {detail}"[:300])
    return HTTPException(
        status_code=503, detail=f"{what} unavailable — is the ML service running on :8100?"
    )


@router.post("/transcribe", response_model=TranscribeOut)
async def transcribe(
    file: UploadFile = File(...),
    session_id: str = Form(...),
    language: str | None = Form(None),
    state: MvpState = Depends(get_state),
) -> TranscribeOut:
    data = await file.read()
    if not data:
        raise HTTPException(status_code=422, detail="Empty audio")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio too long")
    form = {"language": language} if language else {}
    files = {"file": (file.filename or "audio.webm", data, file.content_type or "audio/webm")}
    try:
        resp = await state.http.post(
            f"{state.settings.ml_service_url}/stt",
            data=form,
            files=files,
            timeout=state.settings.ml_timeout_s,
        )
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise _upstream(exc, "Transcription") from exc
    body = resp.json()
    return TranscribeOut(text=(body.get("text") or "").strip(), language=body.get("language"))


@router.post("/speak", response_class=Response, responses={200: {"content": {"audio/wav": {}}}})
async def speak(body: SpeakIn, state: MvpState = Depends(get_state)) -> Response:
    payload = {"text": body.text, "language": body.language, "style": body.style}
    try:
        resp = await state.http.post(
            f"{state.settings.ml_service_url}/tts",
            json=payload,
            timeout=state.settings.ml_timeout_s,
        )
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise _upstream(exc, "Speech synthesis") from exc
    return Response(content=resp.content, media_type="audio/wav")
