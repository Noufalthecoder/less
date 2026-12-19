# infra — running LESS.

Models run **natively** (Metal); Docker only runs data services on the Mac. On a Linux server the
same compose file runs everything under the `server` profile and vLLM replaces Ollama.

## Layout

| Path | What |
|---|---|
| `docker-compose.yml` | Default profile: `valkey`, `seaweedfs` (+ one-shot `seaweedfs-init` bucket bootstrap). Profile `server`: `postgres`, `api`, `worker`, `web`, `caddy`, `glitchtip` (+ worker, migrate, postgres, valkey) |
| `caddy/Caddyfile` | TLS, `/api/*` → api:8000 (prefix kept, API serves `/api/v1`), everything else → web:3000, security headers, zstd/gzip. Domain from `DOMAIN` |
| `docker/*.Dockerfile` | `api` (uv, non-root, uvicorn), `worker` (celery `--pool=threads`), `web` (Next.js standalone, pnpm via corepack). Build context = repo root |
| `launchd/*.plist.template` | `ai.less.ollama`, `ai.less.ml` LaunchAgents |
| `scripts/` | `bootstrap-mac.sh`, `dev.sh`, `check-models.sh`, `backup-db.sh`, `install-launchd.sh`, `uninstall-launchd.sh` |
| `seaweedfs/entrypoint.sh` | Renders S3 credentials from env, starts single-node SeaweedFS |
| `.env.example` | Template for the repo-root `.env` (placeholders only) |

## Mac (dev / pilot)

```bash
infra/scripts/bootstrap-mac.sh        # checks brew deps, pgvector, Ollama models; creates .env + DB role/db
$EDITOR .env                          # replace every change-me
infra/scripts/dev.sh                  # valkey + seaweedfs in Docker, prints the native commands
```

Then, natively (or once: `infra/scripts/install-launchd.sh` to run Ollama + ML as LaunchAgents,
logs in `~/Library/Logs/less/`; remove with `uninstall-launchd.sh`):

| Process | Command |
|---|---|
| Ollama | `ollama serve` (with the env in `launchd/ai.less.ollama.plist.template`) |
| ML service | `cd services/ml && uv sync && uv run uvicorn less_ml.main:app --host 127.0.0.1 --port 8100` |
| API | `cd apps/api && uv run uvicorn less_api.main:app --reload --port 8000` |
| Worker | `cd apps/api && uv run celery -A less_api.worker.celery_app worker --pool=threads` |
| Web | `pnpm --filter @less/web dev` |

`infra/scripts/check-models.sh` checks that each Ollama model answers and that bge-m3 returns
1024-d vectors. It loads one model at a time and unloads it afterwards.

### ML service heavy extras (separate step, needs approval)

`uv sync` installs only the base service. Without the extras, `/health`, and `/parse` for md/txt, work.
The other endpoints return 503 and say which extra is missing. To install the extras:

```bash
cd services/ml && uv sync --extra parse --extra rerank --extra voice
```

| Extra | Brings | Weights downloaded on first use (approx.) |
|---|---|---|
| `parse` | Docling (+ torch) | layout/table models ~0.5 GB |
| `rerank` | sentence-transformers (+ torch) | bge-reranker-v2-m3 ~2.3 GB |
| `voice` | pywhispercpp, Kokoro, Indic Parler-TTS | whisper large-v3-turbo ~1.6 GB, Kokoro-82M ~0.35 GB, indic-parler-tts ~3.8 GB |

`/stt` needs **ffmpeg** (`brew install ffmpeg`) to convert webm/ogg audio.
Weights go to `ML_MODELS_DIR` (default `~/.cache/less/models`) and the Hugging Face cache.

### Memory tuning (16 GB)

- Docker Desktop → Settings → Resources → Memory: **4 GB** (default 8 GB). Valkey + SeaweedFS have
  `mem_limit` 384 MB / 512 MB.
- Ollama: `OLLAMA_MAX_LOADED_MODELS=2`, `OLLAMA_NUM_PARALLEL=2`, `OLLAMA_KEEP_ALIVE=10m`,
  `OLLAMA_FLASH_ATTENTION=1`, `OLLAMA_KV_CACHE_TYPE=q8_0`, context 4096 (set in the plist).
- ML service: `ML_MAX_LOADED=2`, `ML_IDLE_TTL_SECONDS=600`. Models load lazily and unload when idle.
- Keep the IDE and browser lean while generating brochures: qwen2.5:7b (~5 GB) + bge-m3 (~1.2 GB) stay loaded.

## Linux server (production)

```bash
cp infra/.env.example .env && $EDITOR .env   # real secrets, DEV_AUTH_BYPASS=false, DOMAIN=your.domain
docker compose -f infra/docker-compose.yml --env-file .env --profile server up -d --build
```

- Postgres runs in the `postgres` container (pgvector/pg17, host port `POSTGRES_PORT`, default 5433).
  api/worker get an in-network `DATABASE_URL` built from `POSTGRES_*`.
- **vLLM replaces Ollama**: run vLLM (OpenAI-compatible) on the GPU host, then set
  `SERVER_LLM_BASE_URL` (e.g. `http://gpu-host:8000`) and `LLM_PROVIDER`/model names in `.env`.
  The app talks the OpenAI API through LiteLLM, so only configuration changes.
- Run the ML service on the GPU host (systemd, `uv sync --extra parse --extra rerank --extra voice`,
  `ML_DEVICE=cuda` or `auto`) and set `SERVER_ML_SERVICE_URL`.
- Caddy gets certificates automatically for `DOMAIN` (ports 80/443 must be reachable).
  GlitchTip is served at `GLITCHTIP_HOST` and on `127.0.0.1:8010`. Point `SENTRY_DSN` at the project you create there.
- The web image needs `output: "standalone"` in `apps/web/next.config.ts`.

## Backups

```bash
infra/scripts/backup-db.sh                       # pg_dump -Fc → data/backups/less-YYYYmmdd-HHMMSS.dump, keeps 14
BACKUP_DIR=/Volumes/backup KEEP=30 infra/scripts/backup-db.sh
pg_restore --clean --if-exists -d "postgresql://…/less" data/backups/less-….dump
```

Schedule it nightly with cron or launchd on the Mac, or with a systemd timer on Linux. Also back up the named volumes
`less_seaweedfs-data` (uploaded documents) and `less_valkey-data`.
`docker compose down` keeps volumes. `down -v` deletes them.

## Ports

| Service | Port | Where |
|---|---|---|
| web (Next.js) | 3000 | native (Mac) / container |
| api (FastAPI) | 8000 | native (Mac) / container |
| ml-service | 8100 | native, 127.0.0.1 |
| Ollama | 11434 | native, 127.0.0.1 |
| PostgreSQL | 5432 native · 5433 server container | |
| Valkey | 6379 | container, 127.0.0.1 |
| SeaweedFS S3 / master / filer | 8333 / 9333 / 8888 | container, 127.0.0.1 |
| Caddy | 80 / 443 | server profile |
| GlitchTip | 8010 | server profile, 127.0.0.1 |
