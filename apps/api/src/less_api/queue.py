"""Job enqueueing abstraction so the API never imports worker code (or blocks on a dead broker)."""

from __future__ import annotations

from typing import Any, Protocol

import anyio

from less_api.errors import ServiceUnavailableError
from less_api.logging import get_logger

log = get_logger(__name__)


class TaskQueue(Protocol):
    async def enqueue(self, task_name: str, *args: Any) -> str: ...


class CeleryTaskQueue:
    def __init__(self) -> None:
        from less_api.worker.celery_app import celery_app

        self._app = celery_app

    async def enqueue(self, task_name: str, *args: Any) -> str:
        def send() -> str:
            result = self._app.send_task(task_name, args=list(args), retry=False)
            return str(result.id)

        try:
            return await anyio.to_thread.run_sync(send)
        except Exception as exc:
            log.error("enqueue_failed", task=task_name, error=str(exc))
            raise ServiceUnavailableError(
                "Job queue unavailable (is Valkey running on REDIS_URL?)"
            ) from exc
