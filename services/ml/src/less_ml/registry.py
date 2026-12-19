"""Lazy model registry with idle-TTL unloading and a cap on resident models.

Models load on first use (in a worker thread), are reference-counted while an inference runs,
and are unloaded by a background sweeper once idle for ``idle_ttl`` seconds. When loading a
model would exceed ``max_loaded``, the least-recently-used idle model is evicted first.
"""

from __future__ import annotations

import asyncio
import contextlib
import gc
import importlib.util
import logging
import shutil
import sys
import time
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any, Literal

from less_ml.errors import BusyError, ExtraNotInstalledError, InferenceTimeoutError

log = logging.getLogger(__name__)

ModelState = Literal["loaded", "unloaded"]


@dataclass(frozen=True)
class ModelProvider:
    """How to load one model. ``load`` runs in a worker thread and returns an engine object."""

    name: str
    extra: str
    load: Callable[[], Any]
    required_modules: tuple[str, ...] = ()
    required_binaries: tuple[str, ...] = ()
    unload: Callable[[Any], None] | None = None

    def missing_modules(self) -> list[str]:
        return [m for m in self.required_modules if importlib.util.find_spec(m) is None]

    def missing_binaries(self) -> list[str]:
        return [b for b in self.required_binaries if shutil.which(b) is None]

    def missing(self) -> list[str]:
        return self.missing_modules() + self.missing_binaries()


@dataclass
class _Entry:
    provider: ModelProvider
    model: Any = None
    last_used: float = 0.0
    in_use: int = 0


class Limiter:
    """Concurrency limit for one endpoint; waiting longer than ``queue_timeout`` -> 503."""

    def __init__(self, name: str, limit: int, queue_timeout: float) -> None:
        self.name = name
        self._sem = asyncio.Semaphore(limit)
        self._queue_timeout = queue_timeout

    async def acquire(self) -> None:
        try:
            await asyncio.wait_for(self._sem.acquire(), self._queue_timeout)
        except TimeoutError as exc:
            raise BusyError(f"{self.name} is busy, retry shortly") from exc

    def release(self) -> None:
        self._sem.release()


@dataclass
class ModelRegistry:
    providers: Iterable[ModelProvider]
    idle_ttl: float = 600.0
    max_loaded: int = 2
    sweep_interval: float = 30.0
    worker_threads: int = 4
    clock: Callable[[], float] = time.monotonic
    _entries: dict[str, _Entry] = field(init=False)
    _load_lock: asyncio.Lock = field(init=False)
    _executor: ThreadPoolExecutor = field(init=False)
    _sweeper: asyncio.Task[None] | None = field(init=False, default=None)

    def __post_init__(self) -> None:
        self._entries = {p.name: _Entry(p) for p in self.providers}
        self._load_lock = asyncio.Lock()
        self._executor = ThreadPoolExecutor(self.worker_threads, thread_name_prefix="ml")

    # ---- introspection -------------------------------------------------------------------
    def status(self) -> dict[str, ModelState]:
        return {n: ("loaded" if e.model is not None else "unloaded") for n, e in self._entries.items()}

    def extras(self) -> dict[str, bool]:
        out: dict[str, bool] = {}
        for e in self._entries.values():
            ok = not e.provider.missing()
            out[e.provider.extra] = out.get(e.provider.extra, True) and ok
        return out

    def check_available(self, name: str) -> None:
        provider = self._entry(name).provider
        modules, binaries = provider.missing_modules(), provider.missing_binaries()
        if modules or binaries:
            raise ExtraNotInstalledError(provider.extra, modules, binaries)

    def _entry(self, name: str) -> _Entry:
        try:
            return self._entries[name]
        except KeyError:
            raise KeyError(f"unknown model {name!r}") from None

    # ---- acquire / release ---------------------------------------------------------------
    async def acquire(self, name: str) -> Any:
        entry = self._entry(name)
        if entry.model is None:
            self.check_available(name)
            async with self._load_lock:
                if entry.model is None:
                    await self._make_room()
                    started = time.perf_counter()
                    log.info("model_loading", extra={"model": name})
                    loop = asyncio.get_running_loop()
                    entry.model = await loop.run_in_executor(self._executor, entry.provider.load)
                    log.info(
                        "model_loaded",
                        extra={"model": name, "load_ms": round((time.perf_counter() - started) * 1000)},
                    )
        entry.in_use += 1
        entry.last_used = self.clock()
        return entry.model

    def release(self, name: str) -> None:
        entry = self._entry(name)
        entry.in_use = max(0, entry.in_use - 1)
        entry.last_used = self.clock()

    async def run(
        self,
        name: str,
        fn: Callable[[Any], Any],
        *,
        limiter: Limiter,
        timeout: float,
    ) -> Any:
        """Run ``fn(model)`` in a worker thread under the endpoint limiter and a timeout.

        On timeout the thread keeps running (threads can't be killed); the limiter slot and model
        reference are only released when it actually finishes, so we never overcommit memory.
        """
        self.check_available(name)
        await limiter.acquire()
        try:
            model = await self.acquire(name)
        except BaseException:
            limiter.release()
            raise
        loop = asyncio.get_running_loop()
        fut = loop.run_in_executor(self._executor, fn, model)

        def _done(_: asyncio.Future[Any]) -> None:
            self.release(name)
            limiter.release()

        fut.add_done_callback(_done)
        try:
            return await asyncio.wait_for(asyncio.shield(fut), timeout)
        except TimeoutError as exc:
            raise InferenceTimeoutError(f"{name} inference exceeded {timeout:.0f}s") from exc

    # ---- eviction ------------------------------------------------------------------------
    async def _make_room(self) -> None:
        loaded = [e for e in self._entries.values() if e.model is not None]
        while len(loaded) >= self.max_loaded:
            idle = sorted((e for e in loaded if e.in_use == 0), key=lambda e: e.last_used)
            if not idle:
                raise BusyError("all loaded models are busy; retry shortly")
            victim = idle[0]
            await self._unload_entry(victim, reason="capacity")
            loaded.remove(victim)

    async def _unload_entry(self, entry: _Entry, reason: str) -> None:
        model, entry.model = entry.model, None
        if model is None:
            return
        log.info("model_unloading", extra={"model": entry.provider.name, "reason": reason})
        hook = entry.provider.unload
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(self._executor, _release_memory, model, hook)

    async def unload(self, name: str) -> bool:
        entry = self._entry(name)
        if entry.model is None or entry.in_use:
            return False
        await self._unload_entry(entry, reason="manual")
        return True

    async def sweep(self) -> list[str]:
        now = self.clock()
        unloaded: list[str] = []
        for entry in self._entries.values():
            if entry.model is not None and entry.in_use == 0 and now - entry.last_used >= self.idle_ttl:
                await self._unload_entry(entry, reason="idle_ttl")
                unloaded.append(entry.provider.name)
        return unloaded

    # ---- lifecycle -----------------------------------------------------------------------
    def start(self) -> None:
        if self._sweeper is None:
            self._sweeper = asyncio.create_task(self._sweep_loop(), name="model-sweeper")

    async def _sweep_loop(self) -> None:
        while True:
            await asyncio.sleep(self.sweep_interval)
            try:
                await self.sweep()
            except Exception:
                log.exception("sweep_failed")

    async def stop(self) -> None:
        if self._sweeper is not None:
            self._sweeper.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._sweeper
            self._sweeper = None
        for entry in self._entries.values():
            await self._unload_entry(entry, reason="shutdown")
        self._executor.shutdown(wait=False, cancel_futures=True)


def _release_memory(model: Any, hook: Callable[[Any], None] | None) -> None:
    if hook is not None:
        hook(model)
    del model
    gc.collect()
    torch = sys.modules.get("torch")
    if torch is not None:
        with contextlib.suppress(Exception):
            if torch.backends.mps.is_available():
                torch.mps.empty_cache()
            elif torch.cuda.is_available():
                torch.cuda.empty_cache()
