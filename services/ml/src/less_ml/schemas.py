"""Request/response models. apps/api consumes these shapes; keep them stable."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

BlockKind = Literal["heading", "paragraph", "table", "list", "image"]


class Table(BaseModel):
    columns: list[str]
    rows: list[list[str]]


class Block(BaseModel):
    kind: BlockKind
    text: str
    level: int | None = None
    table: Table | None = None


class Page(BaseModel):
    number: int
    blocks: list[Block]


class ParseMetadata(BaseModel):
    title: str | None = None
    page_count: int
    mime_type: str


class ParseResponse(BaseModel):
    pages: list[Page]
    metadata: ParseMetadata


class RerankRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)
    documents: list[str] = Field(min_length=1)
    top_k: int = Field(default=10, ge=1)


class RerankResult(BaseModel):
    index: int
    score: float


class RerankResponse(BaseModel):
    results: list[RerankResult]


class SttResponse(BaseModel):
    text: str
    language: str


class TtsRequest(BaseModel):
    text: str = Field(min_length=1)
    language: str = Field(default="en", min_length=2, max_length=8)
    style: Literal["professional", "conversational", "technical"] = "professional"


class HealthResponse(BaseModel):
    status: Literal["ok"]
    models: dict[str, Literal["loaded", "unloaded"]]
    device: str
    extras: dict[str, bool]
