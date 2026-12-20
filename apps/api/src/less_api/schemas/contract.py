"""Shared API contract consumed by apps/web. Keep field names stable."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

BlockType = Literal["heading", "text", "list", "table", "image", "callout", "metric", "chart"]
DocumentStatus = Literal["uploaded", "processing", "ready", "failed"]
BrochureStatus = Literal["draft", "published"]
Language = Literal["en", "ml", "ta", "hi"]


class _Content(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HeadingContent(_Content):
    text: str
    level: int = Field(default=2, ge=1, le=6)


class TextContent(_Content):
    html: str


class ListContent(_Content):
    items: list[str]
    ordered: bool = False


class TableContent(_Content):
    columns: list[str]
    rows: list[list[str]]
    caption: str | None = None


class ImageContent(_Content):
    url: str
    alt: str
    caption: str | None = None


class CalloutContent(_Content):
    tone: Literal["info", "warning", "success"] = "info"
    title: str
    body: str


class MetricContent(_Content):
    label: str
    value: str
    unit: str | None = None
    note: str | None = None


class ChartDatum(_Content):
    label: str
    value: float
    note: str | None = None
    start: float | None = None


class ChartContent(_Content):
    kind: Literal["bar", "line", "pie", "donut", "progress", "compare", "timeline", "funnel", "steps"]
    title: str
    data: list[ChartDatum]
    unit: str | None = None
    max: float | None = None


CONTENT_MODELS: dict[str, type[_Content]] = {
    "heading": HeadingContent,
    "text": TextContent,
    "list": ListContent,
    "table": TableContent,
    "image": ImageContent,
    "callout": CalloutContent,
    "metric": MetricContent,
    "chart": ChartContent,
}

# Block types that state facts and therefore must cite source chunks.
FACTUAL_BLOCK_TYPES: frozenset[str] = frozenset(
    {"text", "list", "table", "callout", "metric", "chart"}
)


class Block(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    type: BlockType
    content: dict[str, Any]
    source_chunk_ids: list[str] = Field(default_factory=list)
    locked: bool = False

    @model_validator(mode="after")
    def _validate_content(self) -> Block:
        model = CONTENT_MODELS[self.type]
        self.content = model.model_validate(self.content).model_dump(exclude_none=True)
        return self


class Page(BaseModel):
    id: uuid.UUID
    title: str
    order: int
    role_tags: list[str] = Field(default_factory=list)
    blocks: list[Block] = Field(default_factory=list)


class Theme(BaseModel):
    primary: str = "#111827"
    font: str = "Inter"


class Brochure(BaseModel):
    id: uuid.UUID
    title: str
    version: int
    status: BrochureStatus
    theme: Theme
    pages: list[Page]
    # Additive (not in the original contract): lets Studio poll after POST /generate.
    generation_status: Literal["pending", "running", "ready", "failed"] = "ready"


class Document(BaseModel):
    id: uuid.UUID
    filename: str
    mime_type: str
    status: DocumentStatus
    page_count: int | None
    created_at: datetime


class Citation(BaseModel):
    chunk_id: str
    document_id: str
    page_number: int | None = None
    section: str | None = None
    quote: str


class LanguageOption(BaseModel):
    code: str
    name: str


class GenerateResponse(BaseModel):
    job_id: str
    brochure_id: uuid.UUID


class PagePatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    blocks: list[Block] | None = None


class PublishResponse(BaseModel):
    share_token: str
    version: int


class ShareResponse(BaseModel):
    brochure: Brochure
    roles: list[str]
    priorities: list[str]
    languages: list[LanguageOption]


class ReaderSessionCreate(BaseModel):
    share_token: str = Field(min_length=8, max_length=128)
    role: str | None = Field(default=None, max_length=64)
    priorities: list[str] | None = Field(default=None, max_length=12)
    language: Language = "en"


class ReaderSessionCreated(BaseModel):
    session_id: uuid.UUID


class ChatRequest(BaseModel):
    session_id: uuid.UUID
    conversation_id: uuid.UUID | None = None
    page_id: uuid.UUID
    block_id: str | None = Field(default=None, max_length=64)
    selected_text: str | None = Field(default=None, max_length=4000)
    question: str = Field(min_length=1, max_length=2000)
    language: Language = "en"


class FeedbackRequest(BaseModel):
    session_id: uuid.UUID
    message_id: uuid.UUID
    rating: Literal["helpful", "not_helpful", "unclear"]
    comment: str | None = Field(default=None, max_length=2000)


class ReaderEventIn(BaseModel):
    type: str = Field(min_length=1, max_length=48)
    page_id: uuid.UUID | None = None
    block_id: str | None = Field(default=None, max_length=64)
    ts: datetime
    data: dict[str, Any] | None = None


class ReaderEventsRequest(BaseModel):
    session_id: uuid.UUID
    events: list[ReaderEventIn] = Field(min_length=1, max_length=500)
