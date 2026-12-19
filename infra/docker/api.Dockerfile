# syntax=docker/dockerfile:1.7
# LESS. API (FastAPI, package `less_api`). Build context = repo root:
#   docker build -f infra/docker/api.Dockerfile -t less/api .

ARG PYTHON_VERSION=3.12
ARG UV_VERSION=0.11

FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv

# ---------------------------------------------------------------- builder
FROM python:${PYTHON_VERSION}-slim-bookworm AS builder
COPY --from=uv /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv
WORKDIR /app/apps/api

# Dependencies first (cached layer), then the project itself.
COPY apps/api/pyproject.toml apps/api/uv.lock* ./
RUN --mount=type=cache,target=/root/.cache/uv \
    if [ -f uv.lock ]; then LOCK=--locked; else LOCK=; fi; \
    uv sync $LOCK --no-dev --no-install-project
COPY apps/api/ ./
RUN --mount=type=cache,target=/root/.cache/uv \
    if [ -f uv.lock ]; then LOCK=--locked; else LOCK=; fi; \
    uv sync $LOCK --no-dev --no-editable

# ---------------------------------------------------------------- runtime
FROM python:${PYTHON_VERSION}-slim-bookworm AS runtime
RUN groupadd --system --gid 10001 less \
 && useradd --system --uid 10001 --gid less --home-dir /app --no-create-home less
ENV PATH="/app/.venv/bin:${PATH}" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY --from=builder --chown=less:less /app/.venv /app/.venv
# Alembic config/migrations, if present, are run from here.
COPY --from=builder --chown=less:less /app/apps/api /app/api
WORKDIR /app/api
USER less
EXPOSE 8000
CMD ["uvicorn", "less_api.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*", "--workers", "2"]
