# syntax=docker/dockerfile:1.7
# LESS. Celery worker. Same image contents as the API; the worker only makes HTTP calls
# to Ollama/vLLM and the ML service (no PyTorch in forked processes).
#   docker build -f infra/docker/worker.Dockerfile -t less/worker .

ARG PYTHON_VERSION=3.12
ARG UV_VERSION=0.11

FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv

FROM python:${PYTHON_VERSION}-slim-bookworm AS builder
COPY --from=uv /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv
WORKDIR /app/apps/api
COPY apps/api/pyproject.toml apps/api/uv.lock* ./
RUN --mount=type=cache,target=/root/.cache/uv \
    if [ -f uv.lock ]; then LOCK=--locked; else LOCK=; fi; \
    uv sync $LOCK --no-dev --no-install-project
COPY apps/api/ ./
RUN --mount=type=cache,target=/root/.cache/uv \
    if [ -f uv.lock ]; then LOCK=--locked; else LOCK=; fi; \
    uv sync $LOCK --no-dev --no-editable

FROM python:${PYTHON_VERSION}-slim-bookworm AS runtime
RUN groupadd --system --gid 10001 less \
 && useradd --system --uid 10001 --gid less --home-dir /app --no-create-home less
ENV PATH="/app/.venv/bin:${PATH}" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    WORKER_CONCURRENCY=4
WORKDIR /app/api
COPY --from=builder --chown=less:less /app/.venv /app/.venv
COPY --from=builder --chown=less:less /app/apps/api /app/api
USER less
CMD ["sh", "-c", "exec celery -A less_api.worker.celery_app worker --pool=threads --concurrency=${WORKER_CONCURRENCY} --loglevel=INFO"]
