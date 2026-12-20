"""Voice for the MVP: POST /voice/transcribe, /voice/speak and GET /voice/status.

Mic -> transcribe -> /chat -> speak. Two server backends:
- ml:     the native ML service (whisper.cpp STT, Kokoro / Indic Parler TTS) on ML_SERVICE_URL.
- openai: any OpenAI-compatible speech API (VOICE_BASE_URL /audio/transcriptions, /audio/speech).
VOICE_PROVIDER=auto uses ml when it answers and openai otherwise (when a voice key is set).
When neither is available, /voice/status says so and the web uses the browser's own speech.
"""

from __future__ import annotations

import time
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from less_api.config import Settings
from less_api.mvp.state import MvpState, get_state

router = APIRouter(prefix="/voice", tags=["voice"])

MAX_AUDIO_BYTES = 15 * 1024 * 1024
Language = Literal["en", "ml", "ta", "hi"]
Style = Literal["professional", "conversational", "technical"]
Provider = Literal["ml", "openai", "none"]

_ML_PROBE_TTL_S = 30.0
_ml_probe: dict[str, float | bool] = {"at": 0.0, "ok": False}


class TranscribeOut(BaseModel):
    text: str
    language: str | None = None


class SpeakIn(BaseModel):
    session_id: str = Field(min_length=1, max_length=200)
    text: str = Field(min_length=1, max_length=2000)
    language: Language = "en"
    style: Style = "professional"


class VoiceStatus(BaseModel):
    provider: Provider
    stt: bool
    tts: bool


async def _ml_available(state: MvpState) -> bool:
    """Is the ML service up with its voice extra? Cached for a few seconds."""
    now = time.monotonic()
    if now - float(_ml_probe["at"]) < _ML_PROBE_TTL_S:
        return bool(_ml_probe["ok"])
    ok = False
    try:
        resp = await state.http.get(f"{state.settings.ml_service_url}/health", timeout=2.0)
        if resp.status_code == 200:
            extras = resp.json().get("extras")
            if isinstance(extras, dict):
                ok = bool(extras.get("voice", True))
            elif isinstance(extras, list):
                ok = "voice" in extras or not extras
            else:
                ok = True
    except (httpx.HTTPError, ValueError):
        ok = False
    _ml_probe.update(at=now, ok=ok)
    return ok


async def _provider(state: MvpState) -> Provider:
    s = state.settings
    if s.voice_provider == "ml":
        return "ml"
    if s.voice_provider == "openai":
        return "openai" if s.voice_key else "none"
    # auto: without a hosted key the ML service is the only option, so call it directly
    # (its errors say what's wrong); with a key, prefer ML only when it is actually up.
    if not s.voice_key:
        return "ml"
    return "ml" if await _ml_available(state) else "openai"


def _upstream(exc: Exception, what: str, provider: Provider) -> HTTPException:
    if isinstance(exc, httpx.HTTPStatusError):
        try:
            detail = exc.response.json().get("detail") or exc.response.text
        except ValueError:
            detail = exc.response.text
        return HTTPException(status_code=502, detail=f"{what} failed: {detail}"[:300])
    where = "the ML service on :8100" if provider == "ml" else "the hosted speech API"
    return HTTPException(status_code=503, detail=f"{what} unavailable: is {where} reachable?")


def _no_voice() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail="Server voice is not configured (no ML service, no VOICE_API_KEY).",
    )


def _tts_voice(settings: Settings, style: Style) -> str:
    return {
        "professional": settings.voice_tts_voice_professional,
        "conversational": settings.voice_tts_voice_conversational,
        "technical": settings.voice_tts_voice_technical,
    }[style]


_STYLE_HINT = {
    "professional": "Speak in a calm, confident, professional tone.",
    "conversational": "Speak in a warm, friendly, conversational tone.",
    "technical": "Speak in a clear, precise, measured technical tone.",
}


@router.get("/status", response_model=VoiceStatus)
async def status(state: MvpState = Depends(get_state)) -> VoiceStatus:
    provider = await _provider(state)
    if provider == "ml" and not await _ml_available(state):
        provider = "none"
    on = provider != "none"
    return VoiceStatus(provider=provider, stt=on, tts=on)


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
    provider = await _provider(state)
    if provider == "none":
        raise _no_voice()
    s = state.settings
    filename = file.filename or "audio.webm"
    content_type = file.content_type or "audio/webm"
    try:
        if provider == "ml":
            resp = await state.http.post(
                f"{s.ml_service_url}/stt",
                data={"language": language} if language else {},
                files={"file": (filename, data, content_type)},
                timeout=s.ml_timeout_s,
            )
        else:
            form = {"model": s.voice_stt_model, "response_format": "json"}
            if language:
                form["language"] = language
            resp = await state.http.post(
                f"{s.voice_base_url.rstrip('/')}/audio/transcriptions",
                headers={"Authorization": f"Bearer {s.voice_key}"},
                data=form,
                files={"file": (filename, data, content_type)},
                timeout=s.llm_timeout_s,
            )
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise _upstream(exc, "Transcription", provider) from exc
    body = resp.json()
    return TranscribeOut(
        text=(body.get("text") or "").strip(), language=body.get("language") or language
    )


@router.post("/speak", response_class=Response, responses={200: {"content": {"audio/wav": {}}}})
async def speak(body: SpeakIn, state: MvpState = Depends(get_state)) -> Response:
    provider = await _provider(state)
    if provider == "none":
        raise _no_voice()
    s = state.settings
    try:
        if provider == "ml":
            resp = await state.http.post(
                f"{s.ml_service_url}/tts",
                json={"text": body.text, "language": body.language, "style": body.style},
                timeout=s.ml_timeout_s,
            )
        else:
            resp = await state.http.post(
                f"{s.voice_base_url.rstrip('/')}/audio/speech",
                headers={"Authorization": f"Bearer {s.voice_key}"},
                json={
                    "model": s.voice_tts_model,
                    "voice": _tts_voice(s, body.style),
                    "input": body.text,
                    "instructions": _STYLE_HINT[body.style],
                    "response_format": "wav",
                },
                timeout=s.llm_timeout_s,
            )
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise _upstream(exc, "Speech synthesis", provider) from exc
    return Response(content=resp.content, media_type="audio/wav")
