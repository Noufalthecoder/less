"""HTTP client for services/ml (Docling parse, reranker, STT, TTS)."""

from __future__ import annotations

from typing import Any, Literal

import httpx
from pydantic import BaseModel, Field

from less_api.config import Settings


class ParsedTable(BaseModel):
    columns: list[str] = Field(default_factory=list)
    rows: list[list[str]] = Field(default_factory=list)


class ParsedBlock(BaseModel):
    kind: Literal["heading", "paragraph", "table", "list", "image"]
    text: str = ""
    level: int | None = None
    table: ParsedTable | None = None


class ParsedPage(BaseModel):
    number: int
    blocks: list[ParsedBlock] = Field(default_factory=list)


class ParseResult(BaseModel):
    pages: list[ParsedPage] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class RerankHit(BaseModel):
    index: int
    score: float


class SttResult(BaseModel):
    text: str
    language: str | None = None


class MLServiceClient:
    def __init__(self, settings: Settings, client: httpx.AsyncClient | None = None) -> None:
        self._base = settings.ml_service_url.rstrip("/")
        self._client = client or httpx.AsyncClient(
            timeout=httpx.Timeout(settings.ml_timeout_s, connect=5.0),
        )
        self._owns = client is None

    async def aclose(self) -> None:
        if self._owns:
            await self._client.aclose()

    async def parse(self, filename: str, data: bytes, mime_type: str) -> ParseResult:
        resp = await self._client.post(
            f"{self._base}/parse", files={"file": (filename, data, mime_type)}
        )
        resp.raise_for_status()
        return ParseResult.model_validate(resp.json())

    async def rerank(self, query: str, documents: list[str], top_k: int) -> list[RerankHit]:
        resp = await self._client.post(
            f"{self._base}/rerank",
            json={"query": query, "documents": documents, "top_k": top_k},
            timeout=30.0,
        )
        resp.raise_for_status()
        return [RerankHit.model_validate(r) for r in resp.json().get("results", [])]

    async def stt(
        self, filename: str, audio: bytes, mime_type: str, language: str | None
    ) -> SttResult:
        data = {"language": language} if language else None
        resp = await self._client.post(
            f"{self._base}/stt", files={"file": (filename, audio, mime_type)}, data=data
        )
        resp.raise_for_status()
        return SttResult.model_validate(resp.json())

    async def tts(self, text: str, language: str, style: str = "professional") -> bytes:
        resp = await self._client.post(
            f"{self._base}/tts", json={"text": text, "language": language, "style": style}
        )
        resp.raise_for_status()
        return resp.content

    async def ping(self) -> bool:
        try:
            resp = await self._client.get(f"{self._base}/health", timeout=2.0)
            return resp.status_code == 200
        except httpx.HTTPError:
            return False
