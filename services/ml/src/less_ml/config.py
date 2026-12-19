"""Service configuration (env prefix ``ML_``; also reads the repo-root ``.env``)."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# src/less_ml/config.py -> parents[4] is the repo root
_REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="ML_",
        env_file=(_REPO_ROOT / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    host: str = "127.0.0.1"
    port: int = 8100
    log_level: str = "INFO"

    # Model lifecycle
    device: Literal["auto", "mps", "cpu", "cuda"] = "auto"
    idle_ttl_seconds: float = Field(default=600, ge=0)
    max_loaded: int = Field(default=2, ge=1)
    sweep_interval_seconds: float = Field(default=30, gt=0)
    models_dir: Path = Path.home() / ".cache" / "less" / "models"
    worker_threads: int = Field(default=4, ge=1)

    # Request limits
    parse_max_mb: float = Field(default=50, gt=0)
    audio_max_mb: float = Field(default=25, gt=0)
    tts_max_chars: int = Field(default=2000, ge=1)
    rerank_max_documents: int = Field(default=200, ge=1)
    rerank_max_doc_chars: int = Field(default=8000, ge=1)

    # Timeouts (seconds). Inference timeouts exclude model load time.
    parse_timeout_seconds: float = 300
    rerank_timeout_seconds: float = 30
    stt_timeout_seconds: float = 120
    tts_timeout_seconds: float = 120
    queue_timeout_seconds: float = 30

    # Per-endpoint concurrency
    parse_concurrency: int = Field(default=1, ge=1)
    rerank_concurrency: int = Field(default=2, ge=1)
    stt_concurrency: int = Field(default=1, ge=1)
    tts_concurrency: int = Field(default=1, ge=1)

    # Models
    docling_ocr: bool = False
    reranker_model: str = "BAAI/bge-reranker-v2-m3"
    reranker_max_length: int = 512
    whisper_model: str = "large-v3-turbo"
    whisper_threads: int = 6
    kokoro_voice: str = "af_heart"
    kokoro_lang_code: str = "a"
    indic_tts_model: str = "ai4bharat/indic-parler-tts"

    @property
    def parse_max_bytes(self) -> int:
        return int(self.parse_max_mb * 1024 * 1024)

    @property
    def audio_max_bytes(self) -> int:
        return int(self.audio_max_mb * 1024 * 1024)


@lru_cache
def get_settings() -> Settings:
    return Settings()
