from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile

from less_ml.backends import INDIC_TTS, KOKORO, WHISPER
from less_ml.backends.audio import encode_wav
from less_ml.backends.tts import KOKORO_LANGS, SUPPORTED_LANGS
from less_ml.deps import AppState, get_state, read_upload
from less_ml.errors import BadInputError
from less_ml.schemas import SttResponse, TtsRequest

router = APIRouter(tags=["voice"])


def normalize_language(language: str | None) -> str | None:
    if not language or not language.strip():
        return None
    return language.strip().lower().replace("_", "-").split("-")[0]


@router.post("/stt")
async def stt(
    state: Annotated[AppState, Depends(get_state)],
    file: Annotated[UploadFile, File(description="webm, ogg, wav, mp3 or m4a audio")],
    language: Annotated[str | None, Form()] = None,
) -> SttResponse:
    data = await read_upload(file, state.settings.audio_max_bytes)
    lang = normalize_language(language)
    filename = file.filename or "audio"

    def run(engine: Any) -> tuple[str, str]:
        result: tuple[str, str] = engine.transcribe(data, filename, lang)
        return result

    text, detected = await state.registry.run(
        WHISPER, run, limiter=state.limiters["stt"], timeout=state.settings.stt_timeout_seconds
    )
    return SttResponse(text=text, language=detected)


@router.post(
    "/tts",
    response_class=Response,
    responses={200: {"content": {"audio/wav": {}}, "description": "16-bit mono WAV"}},
)
async def tts(body: TtsRequest, state: Annotated[AppState, Depends(get_state)]) -> Response:
    settings = state.settings
    text = body.text.strip()
    if not text:
        raise BadInputError("text is empty")
    if len(text) > settings.tts_max_chars:
        raise BadInputError(f"text exceeds {settings.tts_max_chars} characters")
    lang = normalize_language(body.language) or "en"
    if lang not in SUPPORTED_LANGS:
        raise BadInputError(
            f"unsupported language {lang!r}; supported: {', '.join(sorted(SUPPORTED_LANGS))}"
        )
    model = KOKORO if lang in KOKORO_LANGS else INDIC_TTS

    def run(engine: Any) -> bytes:
        samples, sample_rate = engine.synthesize(text, lang, body.style)
        return encode_wav(samples, sample_rate)

    wav: bytes = await state.registry.run(
        model, run, limiter=state.limiters["tts"], timeout=settings.tts_timeout_seconds
    )
    return Response(content=wav, media_type="audio/wav", headers={"X-Model": model})
