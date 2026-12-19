"""Celery app (broker + result backend: Valkey via redis://).

Workers make HTTP calls only (Ollama, ml-service): no torch in forked processes, because
fork + Metal crashes on macOS. Run with --pool=threads.
"""

from __future__ import annotations

from celery import Celery

from less_api.config import get_settings

settings = get_settings()

celery_app = Celery("less", broker=settings.redis_url, backend=settings.redis_url)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_track_started=True,
    result_expires=24 * 3600,
    broker_connection_retry_on_startup=True,
    broker_transport_options={"max_retries": 1, "interval_start": 0, "interval_step": 0.5},
    task_default_queue="less",
    imports=("less_api.worker.tasks",),
)
