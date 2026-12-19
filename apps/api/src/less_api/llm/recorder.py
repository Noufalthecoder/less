"""Every model call is recorded to llm_calls (tokens, latency, model, cache hit)."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from less_api.db.models import LLMCall
from less_api.logging import get_logger

log = get_logger(__name__)


@dataclass(frozen=True, slots=True)
class CallRecord:
    task: str
    model: str
    latency_ms: int
    prompt_tokens: int | None = None
    completion_tokens: int | None = None
    cache_hit: bool = False
    success: bool = True
    error: str | None = None
    organisation_id: uuid.UUID | None = None


class LLMCallRecorder(Protocol):
    async def record(self, call: CallRecord) -> None: ...


class NullRecorder:
    async def record(self, call: CallRecord) -> None:
        return None


class MemoryRecorder:
    """Test helper."""

    def __init__(self) -> None:
        self.calls: list[CallRecord] = []

    async def record(self, call: CallRecord) -> None:
        self.calls.append(call)


class DBRecorder:
    """Writes in its own short transaction so it never interferes with the caller's session."""

    def __init__(self, factory: async_sessionmaker[AsyncSession]) -> None:
        self._factory = factory

    async def record(self, call: CallRecord) -> None:
        try:
            async with self._factory() as session:
                session.add(
                    LLMCall(
                        organisation_id=call.organisation_id,
                        task=call.task,
                        model=call.model,
                        prompt_tokens=call.prompt_tokens,
                        completion_tokens=call.completion_tokens,
                        latency_ms=call.latency_ms,
                        cache_hit=call.cache_hit,
                        success=call.success,
                        error=(call.error or None) and call.error[:2000],
                    )
                )
                await session.commit()
        except Exception:  # recording must never break the request
            log.warning("llm_call_record_failed", task=call.task, model=call.model, exc_info=True)
