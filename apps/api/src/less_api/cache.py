"""Answer cache (Valkey with in-memory fallback). Key per TECH_STACK §6:
(doc_version, permission_scope, element_id, normalized_question, lang)."""

from __future__ import annotations

import hashlib
import json
import re
import time
import unicodedata
from typing import Any, Protocol

from redis.asyncio import Redis

from less_api.logging import get_logger

log = get_logger(__name__)

_WS = re.compile(r"\s+")
_PUNCT = re.compile(r"[^\w\s]", re.UNICODE)


def normalize_question(q: str) -> str:
    q = unicodedata.normalize("NFC", q).casefold()
    q = _PUNCT.sub(" ", q)
    return _WS.sub(" ", q).strip()


def answer_cache_key(
    doc_version: str, permission_scope: str, element_id: str, question: str, lang: str
) -> str:
    parts = [doc_version, permission_scope, element_id, normalize_question(question), lang]
    digest = hashlib.sha256("\x1f".join(parts).encode()).hexdigest()
    return f"less:answer:{digest}"


class Cache(Protocol):
    async def get_json(self, key: str) -> Any | None: ...
    async def set_json(self, key: str, value: Any, ttl_s: int) -> None: ...


class MemoryCache:
    def __init__(self, max_items: int = 2048) -> None:
        self._data: dict[str, tuple[float, str]] = {}
        self._max = max_items

    async def get_json(self, key: str) -> Any | None:
        item = self._data.get(key)
        if item is None:
            return None
        expires, raw = item
        if expires < time.monotonic():
            self._data.pop(key, None)
            return None
        return json.loads(raw)

    async def set_json(self, key: str, value: Any, ttl_s: int) -> None:
        if len(self._data) >= self._max:
            self._data.pop(next(iter(self._data)))
        self._data[key] = (time.monotonic() + ttl_s, json.dumps(value))


class RedisCache:
    """Valkey-backed cache; if Valkey is unreachable it degrades to an in-process cache."""

    def __init__(self, client: Redis) -> None:
        self._r = client
        self._fallback = MemoryCache()

    async def get_json(self, key: str) -> Any | None:
        try:
            raw = await self._r.get(key)
        except Exception:
            log.debug("cache_get_fallback")
            return await self._fallback.get_json(key)
        return json.loads(raw) if raw else None

    async def set_json(self, key: str, value: Any, ttl_s: int) -> None:
        try:
            await self._r.set(key, json.dumps(value), ex=ttl_s)
        except Exception:
            log.debug("cache_set_fallback")
            await self._fallback.set_json(key, value, ttl_s)
