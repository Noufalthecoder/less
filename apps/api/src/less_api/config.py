"""Application settings loaded from environment variables (and an optional .env file)."""

from __future__ import annotations

import uuid
from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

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
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])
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

    # --- ml-service (Docling, reranker, STT, TTS) ---
    ml_service_url: str = "http://localhost:8100"
    ml_timeout_s: float = 300.0
    rerank_enabled: bool = True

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

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, v: object) -> object:
        if isinstance(v, str) and not v.strip().startswith("["):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
