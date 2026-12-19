#!/usr/bin/env bash
# pg_dump the LESS. database (custom format, compressed) with rotation.
#   infra/scripts/backup-db.sh                       # uses DATABASE_URL from .env
#   BACKUP_DIR=/Volumes/backup KEEP=30 infra/scripts/backup-db.sh
# Restore: pg_restore --clean --if-exists -d <url> <file>.dump
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$REPO/data/backups}"
KEEP="${KEEP:-14}"

if [[ -z "${DATABASE_URL:-}" && -f "$REPO/.env" ]]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$REPO/.env" | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')"
fi
: "${DATABASE_URL:?DATABASE_URL not set (env or .env)}"
# libpq does not understand SQLAlchemy driver suffixes (postgresql+asyncpg://)
PG_URL="$(sed -E 's#^postgres(ql)?\+[a-z0-9]+://#postgresql://#' <<<"$DATABASE_URL")"

PG_DUMP="${PG_DUMP:-}"
if [[ -z "$PG_DUMP" ]]; then
  for c in "$(brew --prefix postgresql@17 2>/dev/null)/bin/pg_dump" /usr/lib/postgresql/17/bin/pg_dump "$(command -v pg_dump || true)"; do
    [[ -n "$c" && -x "$c" ]] && { PG_DUMP="$c"; break; }
  done
fi
[[ -x "${PG_DUMP:-}" ]] || { echo "pg_dump (v17) not found; set PG_DUMP" >&2; exit 1; }

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/less-$STAMP.dump"
TMP="$OUT.partial"
trap 'rm -f "$TMP"' EXIT

"$PG_DUMP" --format=custom --compress=6 --no-owner --no-privileges --file="$TMP" "$PG_URL"
mv "$TMP" "$OUT"
chmod 600 "$OUT"
echo "backup: $OUT ($(du -h "$OUT" | cut -f1))"

# Rotation: keep the newest $KEEP dumps.
ls -1t "$BACKUP_DIR"/less-*.dump 2>/dev/null | tail -n +"$((KEEP + 1))" | while IFS= read -r old; do
  rm -f -- "$old" && echo "pruned: $old"
done
