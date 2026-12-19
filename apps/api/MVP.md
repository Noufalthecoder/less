# LESS. MVP (simulation first)

Mounted endpoints (everything else under `src/less_api/modules/*` is paused and not imported):

- `GET /healthz` -> `{"status":"ok","db":bool,"ollama":bool}`
- `POST /api/v1/documents` (multipart `file`; .txt/.md/.pdf) · `GET /api/v1/documents` · `GET /api/v1/documents/{id}`
- `POST /api/v1/chat` -> SSE: `meta` -> `token`* -> `citations` -> `done` (or `error`)

Code: `src/less_api/mvp/` and `src/less_api/main.py`. Uploads land in `apps/api/data/uploads`
(extracted text kept as `<id>.txt` next to the file).

## Run

Prerequisites: Postgres `less` on localhost:5432 (migrated), `qwen2.5:7b-instruct` pulled in Ollama.

```sh
# 1. model runtime
ollama serve

# 2. API (from apps/api)
cd apps/api
uv run uvicorn less_api.main:app --port 8000

# 3. web, live mode (from repo root)
cd apps/web && NEXT_PUBLIC_DEMO_LIVE=1 pnpm dev

# 4. open
open http://localhost:3000/demo
```

Without `NEXT_PUBLIC_DEMO_LIVE=1`, /demo uses the in-browser mock and shows a "Simulated" badge;
with it, chat goes to the API and the badge reads "Live · qwen2.5". The selected block's text
(or the whole current page when nothing is selected) is sent as `selected_text`.

## Smoke test

```sh
curl -s localhost:8000/healthz
curl -sN -X POST localhost:8000/api/v1/chat -H 'content-type: application/json' -d '{
  "session_id":"s1","page_id":"pricing",
  "selected_text":"Platform licence INR 4,50,000 per year. Implementation billed separately at INR 1,20,000.",
  "question":"Does the price include implementation?","language":"en"}'
curl -s -F file=@notes.md localhost:8000/api/v1/documents
curl -s localhost:8000/api/v1/documents
```

## Checks

```sh
uv run ruff check src tests
uv run pytest -q   # Ollama is mocked; the upload test needs local Postgres (skipped if down)
```
