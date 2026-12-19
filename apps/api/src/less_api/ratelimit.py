"""Token-bucket rate limiting for public (share-link) endpoints, per IP and per share token."""

from __future__ import annotations

import time
from typing import Protocol

from redis.asyncio import Redis

from less_api.logging import get_logger

log = get_logger(__name__)


class RateLimiter(Protocol):
    async def allow(self, key: str, cost: float = 1.0) -> bool: ...


class InMemoryTokenBucket:
    def __init__(self, capacity: int, refill_per_s: float, max_keys: int = 50_000) -> None:
        self.capacity = float(capacity)
        self.refill = refill_per_s
        self._buckets: dict[str, tuple[float, float]] = {}
        self._max_keys = max_keys

    async def allow(self, key: str, cost: float = 1.0) -> bool:
        now = time.monotonic()
        tokens, last = self._buckets.get(key, (self.capacity, now))
        tokens = min(self.capacity, tokens + (now - last) * self.refill)
        allowed = tokens >= cost
        if allowed:
            tokens -= cost
        if len(self._buckets) >= self._max_keys and key not in self._buckets:
            self._buckets.pop(next(iter(self._buckets)))
        self._buckets[key] = (tokens, now)
        return allowed


_LUA = """
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local data = redis.call('HMGET', key, 't', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts = tonumber(data[2]) or now
tokens = math.min(capacity, tokens + (now - ts) * refill)
local allowed = 0
if tokens >= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HSET', key, 't', tokens, 'ts', now)
redis.call('EXPIRE', key, math.ceil(capacity / refill) + 60)
return allowed
"""


class RedisTokenBucket:
    """Valkey-backed bucket; on Valkey failure it falls back to an in-process bucket."""

    def __init__(self, client: Redis, capacity: int, refill_per_s: float) -> None:
        self._r = client
        self.capacity = capacity
        self.refill = refill_per_s
        self._fallback = InMemoryTokenBucket(capacity, refill_per_s)

    async def allow(self, key: str, cost: float = 1.0) -> bool:
        try:
            result = await self._r.eval(
                _LUA, 1, f"less:rl:{key}", self.capacity, self.refill, time.time(), cost
            )
            return bool(int(result))
        except Exception:
            log.warning("rate_limit_backend_unavailable", exc_info=False)
            return await self._fallback.allow(key, cost)
