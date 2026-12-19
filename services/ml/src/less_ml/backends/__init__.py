"""Model providers. Each heavy import happens inside ``load`` so the base install stays light."""

from __future__ import annotations

from typing import Any, Protocol

from less_ml.config import Settings
from less_ml.device import resolve_device
from less_ml.registry import ModelProvider
from less_ml.schemas import ParseResponse

DOCLING = "docling"
RERANKER = "reranker"
WHISPER = "whisper"
KOKORO = "kokoro"
INDIC_TTS = "indic_parler_tts"


class ParserEngine(Protocol):
    def parse(self, data: bytes, filename: str, mime_type: str) -> ParseResponse: ...


class RerankEngine(Protocol):
    def score(self, query: str, documents: list[str]) -> list[float]: ...


class SttEngine(Protocol):
    def transcribe(self, audio: bytes, filename: str, language: str | None) -> tuple[str, str]: ...


class TtsEngine(Protocol):
    def synthesize(self, text: str, language: str, style: str = ...) -> tuple[Any, int]: ...


def build_providers(settings: Settings) -> list[ModelProvider]:
    def device() -> str:
        return resolve_device(settings.device)

    def load_docling() -> ParserEngine:
        from less_ml.backends.docling_parse import DoclingEngine

        return DoclingEngine(device(), ocr=settings.docling_ocr)

    def load_reranker() -> RerankEngine:
        from less_ml.backends.rerank import CrossEncoderEngine

        return CrossEncoderEngine(settings.reranker_model, device(), settings.reranker_max_length)

    def load_whisper() -> SttEngine:
        from less_ml.backends.stt import WhisperEngine

        return WhisperEngine(settings.whisper_model, settings.models_dir, settings.whisper_threads)

    def load_kokoro() -> TtsEngine:
        from less_ml.backends.tts import KokoroEngine

        return KokoroEngine(device(), settings.kokoro_voice, settings.kokoro_lang_code)

    def load_indic() -> TtsEngine:
        from less_ml.backends.tts import IndicParlerEngine

        return IndicParlerEngine(settings.indic_tts_model, device())

    return [
        ModelProvider(DOCLING, "parse", load_docling, required_modules=("docling",)),
        ModelProvider(
            RERANKER, "rerank", load_reranker, required_modules=("sentence_transformers", "torch")
        ),
        ModelProvider(
            WHISPER,
            "voice",
            load_whisper,
            required_modules=("pywhispercpp", "numpy"),
            required_binaries=("ffmpeg",),
        ),
        ModelProvider(KOKORO, "voice", load_kokoro, required_modules=("kokoro", "torch", "numpy")),
        ModelProvider(
            INDIC_TTS, "voice", load_indic, required_modules=("parler_tts", "transformers", "torch")
        ),
    ]
