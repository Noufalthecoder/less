#!/usr/bin/env bash
# Start the Docker-side dev services (valkey + seaweedfs) and print how to run the rest natively.
#   infra/scripts/dev.sh          # up
#   infra/scripts/dev.sh down     # stop (volumes kept)
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE=(docker compose -f "$REPO/infra/docker-compose.yml")
[[ -f "$REPO/.env" ]] && COMPOSE+=(--env-file "$REPO/.env")

if [[ "${1:-up}" == "down" ]]; then
  "${COMPOSE[@]}" down
  exit 0
fi

[[ -f "$REPO/.env" ]] || echo "WARN: no .env — run infra/scripts/bootstrap-mac.sh first" >&2

"${COMPOSE[@]}" up -d --wait valkey seaweedfs
"${COMPOSE[@]}" up seaweedfs-init --exit-code-from seaweedfs-init >/dev/null && echo "S3 bucket ready"
"${COMPOSE[@]}" ps

ollama_up=no; ml_up=no
curl -fsS -m 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1 && ollama_up=yes
curl -fsS -m 2 http://127.0.0.1:8100/health >/dev/null 2>&1 && ml_up=yes

cat <<EOF

Docker services are up (valkey :6379, seaweedfs S3 :8333). Postgres runs natively on :5432.

Run the rest natively, one terminal each:

  # Ollama (Metal)                                  running: $ollama_up
  OLLAMA_MAX_LOADED_MODELS=2 OLLAMA_NUM_PARALLEL=2 OLLAMA_KEEP_ALIVE=10m \\
  OLLAMA_FLASH_ATTENTION=1 OLLAMA_KV_CACHE_TYPE=q8_0 ollama serve
  #   (or once: infra/scripts/install-launchd.sh — runs Ollama + ML as LaunchAgents)

  # ML service :8100 (Docling, reranker, STT, TTS)  running: $ml_up
  cd $REPO/services/ml && PYTORCH_ENABLE_MPS_FALLBACK=1 uv run uvicorn less_ml.main:app --host 127.0.0.1 --port 8100

  # API :8000
  cd $REPO/apps/api && uv run alembic upgrade head && uv run uvicorn less_api.main:app --reload --port 8000

  # Worker (threads pool: no fork + Metal)
  cd $REPO/apps/api && uv run celery -A less_api.worker.celery_app worker --pool=threads --concurrency=4 --loglevel=INFO

  # Web :3000
  cd $REPO && pnpm install && pnpm --filter @less/web dev

Check models: infra/scripts/check-models.sh     Stop docker services: infra/scripts/dev.sh down
EOF
