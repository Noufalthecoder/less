"""Speech-to-text with whisper.cpp (Metal) via pywhispercpp."""

from __future__ import annotations

import logging
from pathlib import Path

from less_ml.backends.audio import ffmpeg_to_pcm_f32

log = logging.getLogger(__name__)


class WhisperEngine:
    def __init__(self, model_name: str, models_dir: Path, threads: int = 6) -> None:
        from pywhispercpp.model import Model

        models_dir.mkdir(parents=True, exist_ok=True)
        self._threads = threads
        self._model = Model(
            model_name,
            models_dir=str(models_dir),
            n_threads=threads,
            print_progress=False,
            print_realtime=False,
            redirect_whispercpp_logs_to=None,
        )

    def transcribe(self, audio: bytes, filename: str, language: str | None) -> tuple[str, str]:
        import numpy as np

        pcm = np.frombuffer(ffmpeg_to_pcm_f32(audio), dtype=np.float32)
        lang = language
        if not lang:
            try:
                (lang, _prob), _all = self._model.auto_detect_language(pcm, n_threads=self._threads)
            except Exception:  # detection is best-effort; whisper still auto-detects internally
                log.warning("language_detect_failed", exc_info=True)
                lang = "auto"
        segments = self._model.transcribe(pcm, language=lang or "auto")
        text = " ".join(s.text.strip() for s in segments).strip()
        return text, lang or "auto"
