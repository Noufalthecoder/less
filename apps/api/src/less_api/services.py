"""Process-wide service container stored on app.state.services."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import jwt
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from less_api.cache import Cache, RedisCache
from less_api.clients.ml import MLServiceClient
from less_api.config import Settings
from less_api.db.session import create_engine, create_session_factory
from less_api.llm import ModelRouter
from less_api.llm.recorder import DBRecorder
from less_api.queue import CeleryTaskQueue, TaskQueue
from less_api.ratelimit import InMemoryTokenBucket, RateLimiter, RedisTokenBucket
from less_api.retrieval.hybrid import HybridRetriever
from less_api.storage import Storage, build_storage
from less_api.translation import Translator


@dataclass
class Services:
    settings: Settings
    engine: AsyncEngine
    session_factory: async_sessionmaker[AsyncSession]
    router: ModelRouter
    ml: MLServiceClient
    storage: Storage
    cache: Cache
    rate_limiter: RateLimiter
    queue: TaskQueue
    translator: Translator
    retriever: HybridRetriever
    redis: Redis | None = None
    jwks: Any = None

    @classmethod
    def build(cls, settings: Settings) -> Services:
        engine = create_engine(settings)
        factory = create_session_factory(engine)
        router = ModelRouter(settings, recorder=DBRecorder(factory))
        ml = MLServiceClient(settings)
        redis = Redis.from_url(settings.redis_url, socket_connect_timeout=1.0, socket_timeout=1.0)
        cache: Cache = RedisCache(redis)
        limiter: RateLimiter
        if settings.rate_limit_backend == "memory":
            limiter = InMemoryTokenBucket(
                settings.rate_limit_capacity, settings.rate_limit_refill_per_s
            )
        else:
            limiter = RedisTokenBucket(
                redis, settings.rate_limit_capacity, settings.rate_limit_refill_per_s
            )
        jwks = jwt.PyJWKClient(settings.auth_jwks_url) if settings.auth_jwks_url else None
        return cls(
            settings=settings,
            engine=engine,
            session_factory=factory,
            router=router,
            ml=ml,
            storage=build_storage(settings),
            cache=cache,
            rate_limiter=limiter,
            queue=CeleryTaskQueue(),
            translator=Translator(router),
            retriever=HybridRetriever(router, ml, settings),
            redis=redis,
            jwks=jwks,
        )

    async def aclose(self) -> None:
        await self.router.aclose()
        await self.ml.aclose()
        if self.redis is not None:
            await self.redis.aclose()
        await self.engine.dispose()
