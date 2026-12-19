"""Model-router value types."""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Literal, TypedDict


class Task(StrEnum):
    ANSWER = "answer"
    GENERATE = "generate"
    ANALYSE = "analyse"
    REWRITE = "rewrite"
    TRANSLATE = "translate"
    CLASSIFY = "classify"
    EMBED = "embed"
    VISION = "vision"


class ChatMessage(TypedDict):
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass(frozen=True, slots=True)
class LLMResult:
    text: str
    model: str
    prompt_tokens: int | None
    completion_tokens: int | None
    latency_ms: int


class LLMError(Exception):
    """Raised when a model call fails after retries or returns invalid structured output."""
