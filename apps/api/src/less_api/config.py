"""Application settings loaded from environment variables (and an optional .env file)."""

from __future__ import annotations

import json
import uuid
from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

LanguageCode = Literal["en", "ml", "ta", "hi"]

SUPPORTED_LANGUAGES: dict[str, str] = {
    "en": "English",
    "ml": "Malayalam",
    "ta": "Tamil",
    "hi": "Hindi",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- app ---
    app_name: str = "LESS. API"
    environment: Literal["development", "test", "staging", "production"] = "development"
    log_level: str = "INFO"
    log_json: bool = True
    api_prefix: str = "/api/v1"
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )
    public_base_url: str = "http://localhost:3000"

    # --- data stores ---
    database_url: str = "postgresql+asyncpg://localhost:5432/less"
    database_echo: bool = False
    database_pool_size: int = 10
    redis_url: str = "redis://localhost:6379/0"

    # --- storage ---
    storage_backend: Literal["local", "s3"] = "local"
    upload_dir: str = "./data/uploads"
    max_upload_mb: int = 50
    s3_endpoint_url: str | None = "http://localhost:8333"
    s3_bucket: str = "less-documents"
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None
    s3_region: str = "us-east-1"

    # --- model runtime (Ollama today, vLLM later: both OpenAI-compatible) ---
    ollama_base_url: str = "http://localhost:11434"
    model_answer: str = "qwen2.5:7b-instruct"
    model_generate: str = "qwen2.5:7b-instruct"
    model_rewrite: str = "qwen2.5:7b-instruct"
    model_translate: str = "gemma3:4b"
    model_classify: str = "llama3.2:latest"
    model_embed: str = "bge-m3"
    model_vision: str = "moondream"
    embedding_dim: int = 1024
    llm_num_ctx: int = 4096
    llm_timeout_s: float = 120.0
    llm_connect_timeout_s: float = 5.0
    llm_max_retries: int = 2
    llm_backoff_base_s: float = 0.5

    # --- hosted model API instead of Ollama (any OpenAI-compatible service) ---
    # LLM_PROVIDER=openai sends chat to {LLM_BASE_URL}/chat/completions and embeddings to
    # {LLM_BASE_URL}/embeddings with the API key. Model names come from MODEL_* above.
    llm_provider: Literal["ollama", "openai"] = "ollama"
    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai"
    llm_api_key: str | None = None
    llm_reasoning_effort: str | None = None  # e.g. "low" for models that think by default
    llm_max_tokens_headroom: int = 0  # extra output tokens so thinking can't eat the answer

    # --- ml-service (Docling, reranker, STT, TTS) ---
    ml_service_url: str = "http://localhost:8100"
    ml_timeout_s: float = 300.0
    rerank_enabled: bool = True

    # --- voice (STT / TTS) ---
    # ml: the native ML service above (whisper.cpp + Kokoro/Indic Parler, ~6 GB of weights).
    # openai: any OpenAI-compatible speech API ({VOICE_BASE_URL}/audio/transcriptions and
    #         /audio/speech), so voice works without the ML service.
    # auto: ml when it answers, otherwise openai if a voice key is set (VOICE_API_KEY, or
    #       LLM_API_KEY when LLM_BASE_URL is the same service as VOICE_BASE_URL).
    # With neither available, /voice/status reports it and the web falls back to the
    # browser's own speech recognition and synthesis.
    voice_provider: Literal["auto", "ml", "openai"] = "auto"
    voice_base_url: str = "https://api.openai.com/v1"
    voice_api_key: str | None = None
    voice_stt_model: str = "whisper-1"
    voice_tts_model: str = "gpt-4o-mini-tts"
    voice_tts_voice_professional: str = "alloy"
    voice_tts_voice_conversational: str = "nova"
    voice_tts_voice_technical: str = "onyx"

    # --- retrieval / chat ---
    retrieval_candidates: int = 20
    retrieval_top_k: int = 6
    rrf_k: int = 60
    context_char_budget: int = 6000
    answer_cache_ttl_s: int = 3600

    # --- auth ---
    dev_auth_bypass: bool = False
    dev_org_id: uuid.UUID = uuid.UUID("00000000-0000-0000-0000-000000000001")
    dev_user_id: uuid.UUID = uuid.UUID("00000000-0000-0000-0000-000000000002")
    auth_jwks_url: str | None = None
    auth_issuer: str | None = None
    auth_audience: str | None = None
    auth_org_claim: str = "organisation_id"

    # --- share links / rate limiting ---
    share_link_ttl_days: int = 30
    rate_limit_capacity: int = 30
    rate_limit_refill_per_s: float = 0.5
    rate_limit_backend: Literal["auto", "memory", "redis"] = "auto"

    # --- background jobs (ingest / analyse / generate) ---
    # inprocess: asyncio tasks inside the API process (no Valkey/Celery needed; default).
    # celery: enqueue to the Celery worker (requires Valkey + `celery -A ... worker`).
    # inline: run the job before the request returns (tests).
    job_backend: Literal["inprocess", "celery", "inline"] = "inprocess"
    job_concurrency: int = 1  # LLM-heavy jobs share one Mac GPU; keep this at 1 locally
    ingest_on_upload: bool = True
    auto_analyse: bool = True
    analysis_roles: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["executive", "product", "developer"]
    )
    furrow_llm_max_chunks: int = 8
    generation_max_pages: int = 5

    @property
    def hosted_llm(self) -> bool:
        return self.llm_provider == "openai"

    @property
    def llm_headers(self) -> dict[str, str]:
        if self.hosted_llm and self.llm_api_key:
            return {"Authorization": f"Bearer {self.llm_api_key}"}
        return {}

    @property
    def voice_key(self) -> str | None:
        """Key for the hosted speech API (falls back to the LLM key on the same service)."""
        if self.voice_api_key:
            return self.voice_api_key
        same = self.llm_base_url.rstrip("/") == self.voice_base_url.rstrip("/")
        return self.llm_api_key if same else None

    @property
    def auth_bypass_active(self) -> bool:
        """Explicit DEV_AUTH_BYPASS, or a local/test run with no JWKS configured."""
        return self.dev_auth_bypass or (
            self.environment in ("development", "test") and not self.auth_jwks_url
        )

    @field_validator("database_url", mode="before")
    @classmethod
    def _async_driver(cls, v: object) -> object:
        """Hosted Postgres (Render, Heroku, ...) hands out postgres:// or postgresql:// URLs;
        the async engine needs the asyncpg driver spelled out."""
        if isinstance(v, str):
            for prefix in ("postgres://", "postgresql://"):
                if v.startswith(prefix):
                    return "postgresql+asyncpg://" + v[len(prefix) :]
        return v

    @field_validator("cors_origins", "analysis_roles", mode="before")
    @classmethod
    def _split_origins(cls, v: object) -> object:
        if isinstance(v, str):
            if v.strip().startswith("["):
                return json.loads(v)
            return [o.strip() for o in v.split(",") if o.strip()]
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
