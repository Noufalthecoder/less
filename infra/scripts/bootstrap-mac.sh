#!/usr/bin/env bash
# Idempotent Mac bootstrap for LESS. — checks tools, Postgres+pgvector, Ollama models, .env.
# Never downloads models and never installs anything without telling you first;
# missing Homebrew packages are only reported (pass --install to brew-install them).
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
INSTALL=0
[[ "${1:-}" == "--install" ]] && INSTALL=1

ok()   { printf '  \033[32mok\033[0m    %s\n' "$*"; }
warn() { printf '  \033[33mwarn\033[0m  %s\n' "$*"; WARNINGS=$((WARNINGS + 1)); }
fail() { printf '  \033[31mfail\033[0m  %s\n' "$*"; FAILURES=$((FAILURES + 1)); }
WARNINGS=0
FAILURES=0

[[ "$(uname -s)" == "Darwin" ]] || { echo "This script is for macOS." >&2; exit 1; }
command -v brew >/dev/null || { echo "Homebrew is required: https://brew.sh" >&2; exit 1; }

# ------------------------------------------------------------------ 1. Homebrew deps
echo "1. Homebrew packages"
check_formula() {
  local formula="$1" required="$2"
  if brew list --formula "$formula" >/dev/null 2>&1; then
    ok "$formula"
  elif [[ $INSTALL -eq 1 ]]; then
    brew install "$formula" && ok "$formula (installed)" || fail "$formula install failed"
  elif [[ "$required" == "required" ]]; then
    fail "$formula missing — brew install $formula"
  else
    warn "$formula missing (optional) — brew install $formula"
  fi
}
check_formula ffmpeg required          # /stt audio conversion
check_formula postgresql@17 required
check_formula uv required
check_formula node required
check_formula valkey optional          # only if you prefer native valkey over the compose one

if command -v corepack >/dev/null; then
  if command -v pnpm >/dev/null; then
    ok "pnpm $(pnpm --version 2>/dev/null)"
  else
    corepack enable && ok "pnpm enabled via corepack" || warn "corepack enable failed (try: sudo corepack enable)"
  fi
else
  warn "corepack not found (ships with node) — cannot enable pnpm"
fi
command -v docker >/dev/null && ok "docker $(docker --version | awk '{print $3}' | tr -d ,)" \
  || warn "docker missing — needed for valkey + seaweedfs (infra/docker-compose.yml)"

# ------------------------------------------------------------------ 2. .env
echo "2. Environment file"
if [[ -f "$REPO/.env" ]]; then
  ok ".env exists (left untouched)"
else
  cp "$REPO/infra/.env.example" "$REPO/.env" && ok "created .env from infra/.env.example — edit secrets before sharing anything"
fi
env_get() { grep -E "^$1=" "$REPO/.env" 2>/dev/null | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }

# ------------------------------------------------------------------ 3. Postgres + pgvector
echo "3. PostgreSQL 17 + pgvector"
PG_PREFIX="$(brew --prefix postgresql@17 2>/dev/null || true)"
PG_BIN="$PG_PREFIX/bin"
if [[ -x "$PG_BIN/psql" ]]; then
  PSQL=("$PG_BIN/psql" -h localhost -p 5432 -d postgres -v ON_ERROR_STOP=1 -Atq)
  if "${PSQL[@]}" -c 'select 1' >/dev/null 2>&1; then
    ok "postgres reachable on :5432 ($("${PSQL[@]}" -c 'show server_version'))"

    if [[ "$("${PSQL[@]}" -c "select count(*) from pg_available_extensions where name='vector'")" == "1" ]]; then
      ok "pgvector available ($("${PSQL[@]}" -c "select default_version from pg_available_extensions where name='vector'"))"
    else
      fail "pgvector not installed for PostgreSQL 17. Build v0.8.1 from source:"
      cat <<EOF
        cd /tmp && git clone --branch v0.8.1 https://github.com/pgvector/pgvector.git
        cd pgvector && make PG_CONFIG=$PG_BIN/pg_config && make install PG_CONFIG=$PG_BIN/pg_config
        brew services restart postgresql@17
EOF
    fi

    # Role + database from DATABASE_URL (postgresql+asyncpg://user:pass@host:port/db)
    DB_URL="$(env_get DATABASE_URL)"
    DB_USER="$(sed -nE 's#^[a-z0-9+]+://([^:@/]+).*#\1#p' <<<"$DB_URL")"
    DB_PASS="$(sed -nE 's#^[a-z0-9+]+://[^:@/]+:([^@]*)@.*#\1#p' <<<"$DB_URL")"
    DB_NAME="$(sed -nE 's#.*/([^/?]+)(\?.*)?$#\1#p' <<<"$DB_URL")"
    DB_USER="${DB_USER:-less}"; DB_NAME="${DB_NAME:-less}"

    if [[ "$("${PSQL[@]}" -c "select count(*) from pg_roles where rolname='$DB_USER'")" == "1" ]]; then
      ok "role $DB_USER exists"
    elif [[ -n "$DB_PASS" ]]; then
      "${PSQL[@]}" -c "create role \"$DB_USER\" login password '${DB_PASS//\'/\'\'}'" && ok "created role $DB_USER"
    else
      warn "role $DB_USER missing and DATABASE_URL has no password — create it manually"
    fi

    if [[ "$("${PSQL[@]}" -c "select count(*) from pg_database where datname='$DB_NAME'")" == "1" ]]; then
      ok "database $DB_NAME exists"
    else
      "$PG_BIN/createdb" -h localhost -p 5432 -O "$DB_USER" "$DB_NAME" && ok "created database $DB_NAME"
    fi
    "$PG_BIN/psql" -h localhost -p 5432 -d "$DB_NAME" -v ON_ERROR_STOP=1 -Atq \
      -c "create extension if not exists vector; create extension if not exists pg_trgm;" \
      && ok "extensions vector + pg_trgm enabled in $DB_NAME" \
      || warn "could not enable extensions in $DB_NAME (needs a superuser)"
  else
    fail "postgres not reachable on localhost:5432 — brew services start postgresql@17"
  fi
else
  fail "psql for postgresql@17 not found"
fi

# ------------------------------------------------------------------ 4. Ollama models
echo "4. Ollama models (never pulled automatically)"
MODELS=(qwen2.5:7b-instruct gemma3:4b llama3.2 bge-m3 moondream)
if command -v ollama >/dev/null; then
  if LIST="$(ollama list 2>/dev/null)"; then
    for m in "${MODELS[@]}"; do
      if awk 'NR>1 {print $1}' <<<"$LIST" | grep -Eq "^${m//./\\.}(:latest)?$|^${m//./\\.}:"; then
        ok "$m"
      else
        warn "$m missing — pull it yourself when ready: ollama pull $m"
      fi
    done
  else
    warn "ollama is installed but not running — start it (infra/scripts/install-launchd.sh or 'ollama serve') and re-run"
  fi
else
  fail "ollama not installed — brew install ollama"
fi

# ------------------------------------------------------------------ 5. ML service venv
echo "5. ML service"
if [[ -x "$REPO/services/ml/.venv/bin/python" ]]; then
  ok "services/ml/.venv present"
else
  warn "services/ml/.venv missing — cd services/ml && uv sync"
fi

# ------------------------------------------------------------------ 6. Docker memory
if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
  MEM_BYTES="$(docker info --format '{{.MemTotal}}' 2>/dev/null || echo 0)"
  MEM_GB=$(( MEM_BYTES / 1024 / 1024 / 1024 ))
  if (( MEM_GB > 5 )); then
    warn "Docker Desktop VM has ~${MEM_GB} GB — set it to 4 GB (Settings → Resources) to leave room for models"
  else
    ok "Docker Desktop VM memory ~${MEM_GB} GB"
  fi
fi

echo
echo "Done: $FAILURES failure(s), $WARNINGS warning(s). Next: infra/scripts/dev.sh"
exit $(( FAILURES > 0 ? 1 : 0 ))
