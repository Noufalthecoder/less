"""Process-wide service container stored on app.state.services.

Everything degrades to local, in-process equivalents when optional infrastructure is absent:
- Valkey down/not installed -> in-memory answer cache and token-bucket rate limiter,
- no Celery worker           -> in-process asyncio job runner (see less_api.jobs),
- ml-service rerank missing  -> retrieval skips the rerank step.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any

import httpx
import jwt
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from less_api.cache import Cache, MemoryCache, RedisCache
from less_api.clients.ml import MLServiceClient
from less_api.config import Settings
from less_api.db.session import create_engine, create_session_factory
from less_api.jobs import JobRunner
from less_api.llm import ModelRouter
from less_api.llm.recorder import DBRecorder
from less_api.logging import get_logger
from less_api.ratelimit import InMemoryTokenBucket, RateLimiter, RedisTokenBucket
from less_api.retrieval.hybrid import HybridRetriever
from less_api.storage import Storage, build_storage
from less_api.translation import Translator

log = get_logger(__name__)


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
    jobs: JobRunner
    translator: Translator
    retriever: HybridRetriever
    redis: Redis | None = None
    jwks: Any = None
    backends: dict[str, str] = field(default_factory=dict)
    _owns_engine: bool = True
    _owns_http: bool = True
    _http: httpx.AsyncClient | None = None

    @classmethod
    def build(
        cls,
        settings: Settings,
        *,
        engine: AsyncEngine | None = None,
        session_factory: async_sessionmaker[AsyncSession] | None = None,
        http: httpx.AsyncClient | None = None,
    ) -> Services:
        owns_engine = engine is None
        engine = engine or create_engine(settings)
        factory = session_factory or create_session_factory(engine)
        owns_http = http is None
        http = http or httpx.AsyncClient(
            timeout=httpx.Timeout(settings.llm_timeout_s, connect=settings.llm_connect_timeout_s)
        )
        router = ModelRouter(settings, client=http, recorder=DBRecorder(factory))
        ml = MLServiceClient(settings, client=http)
        celery = None
        if settings.job_backend == "celery":
            from less_api.queue import CeleryTaskQueue

            celery = CeleryTaskQueue()
        jobs = JobRunner(
            factory,
            backend=settings.job_backend,
            concurrency=settings.job_concurrency,
            celery=celery,
        )
        jwks = jwt.PyJWKClient(settings.auth_jwks_url) if settings.auth_jwks_url else None
        return cls(
            settings=settings,
            engine=engine,
            session_factory=factory,
            router=router,
            ml=ml,
            storage=build_storage(settings),
            cache=MemoryCache(),
            rate_limiter=InMemoryTokenBucket(
                settings.rate_limit_capacity, settings.rate_limit_refill_per_s
            ),
            jobs=jobs,
            translator=Translator(router),
            retriever=HybridRetriever(router, ml, settings),
            jwks=jwks,
            backends={"cache": "memory", "rate_limit": "memory", "jobs": settings.job_backend},
            _owns_engine=owns_engine,
            _owns_http=owns_http,
            _http=http,
        )

    async def start(self) -> None:
        """Pick Valkey-backed cache/limiter only if Valkey answers; recover stale jobs."""
        s = self.settings
        if s.rate_limit_backend != "memory":
            redis = Redis.from_url(s.redis_url, socket_connect_timeout=0.5, socket_timeout=1.0)
            try:
                await asyncio.wait_for(redis.ping(), timeout=1.0)
            except Exception:
                await redis.aclose()
                log.info("valkey_unavailable_using_memory_backends", url=s.redis_url)
            else:
                self.redis = redis
                self.cache = RedisCache(redis)
                self.rate_limiter = RedisTokenBucket(
                    redis, s.rate_limit_capacity, s.rate_limit_refill_per_s
                )
                self.backends.update(cache="valkey", rate_limit="valkey")
        try:
            recovered = await self.jobs.recover_interrupted()
            if recovered:
                log.info("jobs_recovered", count=recovered)
        except Exception:
            log.warning("job_recovery_failed", exc_info=True)

    async def aclose(self) -> None:
        await self.jobs.aclose()
        if self._owns_http and self._http is not None:
            await self._http.aclose()
        if self.redis is not None:
            await self.redis.aclose()
        if self._owns_engine:
            await self.engine.dispose()
