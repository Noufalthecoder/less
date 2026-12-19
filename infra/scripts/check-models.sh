#!/usr/bin/env bash
# Verify each Ollama model responds: /api/tags lists it, a 1-line generate works,
# and bge-m3 returns 1024-d embeddings. Loads models one at a time (16 GB Mac).
#   OLLAMA_BASE_URL=http://127.0.0.1:11434 infra/scripts/check-models.sh
set -uo pipefail

BASE="${OLLAMA_BASE_URL:-http://127.0.0.1:11434}"
BASE="${BASE%/}"; BASE="${BASE%/v1}"
CHAT_MODELS=(qwen2.5:7b-instruct gemma3:4b llama3.2:latest)
EMBED_MODEL="bge-m3"
VISION_MODEL="moondream"
EXPECTED_DIM=1024
FAIL=0

command -v curl >/dev/null || { echo "curl required" >&2; exit 1; }
command -v python3 >/dev/null || { echo "python3 required (JSON parsing)" >&2; exit 1; }
json() { python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }

TAGS="$(curl -fsS -m 5 "$BASE/api/tags")" || { echo "Ollama not reachable at $BASE" >&2; exit 1; }
NAMES="$(json "'\n'.join(m['name'] for m in d.get('models', []))" <<<"$TAGS")"

has_model() { grep -qx "$1" <<<"$NAMES" || grep -qx "$1:latest" <<<"$NAMES"; }

unload() {  # free memory before the next model
  curl -fsS -m 30 "$BASE/api/generate" -d "{\"model\":\"$1\",\"keep_alive\":0}" >/dev/null 2>&1 || true
}

check_generate() {
  local m="$1" t0 out
  if ! has_model "$m"; then echo "FAIL $m: not in /api/tags (ollama pull $m)"; FAIL=1; return; fi
  t0=$(date +%s)
  out="$(curl -fsS -m 180 "$BASE/api/generate" -d "{\"model\":\"$m\",\"prompt\":\"Reply with one word: ok\",\"stream\":false,\"options\":{\"num_predict\":8,\"num_ctx\":1024,\"temperature\":0}}" \
        | json "d.get('response','').strip().replace('\n',' ')[:40]")" \
    && echo "ok   $m: \"$out\" ($(( $(date +%s) - t0 ))s)" \
    || { echo "FAIL $m: generate failed"; FAIL=1; }
  unload "$m"
}

for m in "${CHAT_MODELS[@]}"; do check_generate "$m"; done
# moondream is a vision model but also answers a text-only prompt.
check_generate "$VISION_MODEL"

if has_model "$EMBED_MODEL"; then
  dim="$(curl -fsS -m 120 "$BASE/api/embed" -d "{\"model\":\"$EMBED_MODEL\",\"input\":\"LESS. brochure pricing\"}" \
         | json "len(d['embeddings'][0])")" || dim="error"
  if [[ "$dim" == "$EXPECTED_DIM" ]]; then
    echo "ok   $EMBED_MODEL: ${dim}-d embedding"
  else
    echo "FAIL $EMBED_MODEL: expected ${EXPECTED_DIM}-d, got $dim"; FAIL=1
  fi
  unload "$EMBED_MODEL"
else
  echo "FAIL $EMBED_MODEL: not in /api/tags (ollama pull $EMBED_MODEL)"; FAIL=1
fi

exit $FAIL
