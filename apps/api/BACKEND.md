# LESS. API: full backend (local, open source)

Everything runs on this Mac: Postgres 17 + pgvector + pg_trgm, Ollama (qwen2.5:7b-instruct,
llama3.2, bge-m3, gemma3:4b), and the ML service on :8100 for voice. Valkey, Celery and Docker
are **optional**: without them the API uses in-memory cache and rate limits and runs jobs as
asyncio tasks in the API process.

The MVP routes (see `MVP.md`) keep their exact request/response shapes; the full backend is
mounted next to them under `/api/v1`.

## Run

```sh
cd apps/api
uv run alembic upgrade head                      # DB `less` (DATABASE_URL), migrations 0001-0002
uv run uvicorn less_api.main:app --port 8000     # API; jobs run in-process
curl -s localhost:8000/healthz                   # {"status":"ok","db":true,"ollama":true}
curl -s localhost:8000/readyz                    # + ml-service, Valkey and which backends are in use
open http://localhost:8000/api/v1/docs           # OpenAPI
```

Checks:

```sh
uv run ruff check src tests && uv run pytest -q   # Ollama mocked, Postgres DB `less_test` (auto-created + migrated)
uv run python scripts/smoke_live.py               # opt-in, real Ollama, a few minutes
uv run python scripts/smoke_live.py ~/path/brochure.pdf --role developer --pages 3
```

Settings (env or `.env`, see `infra/.env.example`): `JOB_BACKEND=inprocess|celery|inline`,
`JOB_CONCURRENCY=1`, `INGEST_ON_UPLOAD=true`, `AUTO_ANALYSE=true`,
`ANALYSIS_ROLES=executive,product,developer`, `FURROW_LLM_MAX_CHUNKS=8`,
`GENERATION_MAX_PAGES=5`, `RATE_LIMIT_BACKEND=auto|memory|redis`.

Auth: with no `AUTH_JWKS_URL` and `ENVIRONMENT=development|test`, every author request maps to
the dev organisation (same org the MVP upload uses). Set `AUTH_JWKS_URL` to require Better Auth
JWTs. Reader endpoints are public and scoped by share token / reader session.

## Pipeline

```
POST /documents ──> extract (pypdf per page | DOCX XML | MD/TXT) ──> sections + page-numbered
   chunks ──> bge-m3 embeddings (pgvector) ──> status ready
        └─(AUTO_ANALYSE)─> key facts + summary (qwen2.5 JSON, cited, numbers checked)
                           stakeholder requirements per role (hybrid retrieval -> qwen2.5)
                           Furrow: deterministic pre-pass + qwen2.5 pass, exact excerpts
POST /documents/{id}/generate {roles, keywords} ──> one brochure per role (draft v1)
PATCH /brochures/{id}/pages/{page_id} (locks + validator warnings) ──> POST /publish
GET /share/{token} ──> POST /reader/sessions ──> /reader/events, /reader/chat, /reader/feedback
GET /analytics/{brochure_id}
```

Every job is a row in `jobs` (`queued → running → succeeded|failed`, error text, result).
Restarting the API marks in-flight in-process jobs (and their documents/brochures) failed
instead of leaving them "processing" forever.

## Endpoints (`/api/v1`)

| Method & path | What | Status |
|---|---|---|
| `GET /healthz` (root) | MVP liveness | real |
| `GET /readyz` (root) | DB, Ollama, ml-service, Valkey + active backends | real |
| `POST /documents` | Upload PDF/DOCX/TXT/MD. Same response as MVP (+ `error`); now `uploaded → processing → ready/failed` via the ingest job. `INGEST_ON_UPLOAD=false` restores the old instant `ready` | real |
| `GET /documents`, `GET /documents/{id}` | MVP list/get (+ `error`) | real |
| `POST /documents/{id}/ingest` | Re-ingest (new document version) | real |
| `GET /documents/{id}/jobs`, `GET /jobs/{id}` | Job status | real |
| `GET /documents/{id}/outline` | Section tree with page ranges, chunk counts | real |
| `POST /documents/{id}/analyse` `{roles?}` | Re-run intelligence + Furrow | real |
| `GET /documents/{id}/intelligence` | status/stage, doc type, cited summary, key facts (`source_chunk_ids`), sections, per-role requirements `addressed/partial/gap` with evidence chunk ids and a coverage score | real (qwen2.5) |
| `GET /documents/{id}/friction?role=&min_severity=` | Findings: category, severity 1-3, exact excerpt, page, explanation, treatment, affected roles, detector; counts by category/severity/page | real |
| `POST /documents/{id}/generate` `{roles[], keywords[], max_pages, title}` | One brochure per stakeholder (empty body = one general brochure, original contract). Returns `job_id`, `brochure_id` (first) + `brochures[]` | real (qwen2.5) |
| `GET /documents/{id}/brochures` | Folder view: brochures of this document with versions and share tokens | real |
| `GET /brochures?document_id=&include_versions=` | List | real |
| `GET /brochures/{id}` / `?version=N` | Draft (editable) / published snapshot | real |
| `GET /brochures/{id}/versions` | Version list | real |
| `PATCH /brochures/{id}/pages/{page_id}` | Replace blocks/title. Locked blocks (pricing/dates/legal) can't change (409). Response adds `checks`: numbers not in cited source, uncited factual blocks | real |
| `POST /brochures/{id}/publish` | Immutable snapshot + share token (+ `share_url`) | real |
| `POST /rewrites`, `/rewrites/{id}/validate`, `/rewrites/{id}/publish` | Stored rewrite proposals with validators (MVP `/rewrite` streaming stays) | real |
| `GET /share/{token}` | Reader payload: published brochure, roles, priorities, languages | real |
| `POST /reader/sessions` | Reader session (role, priorities, language) | real |
| `POST /reader/events` | `page_view`, `dwell` (`data.ms`), `revisit`, `scroll_reversal`, any other type stored | real |
| `POST /reader/feedback` | `helpful / not_helpful / unclear` on an answer of this session | real |
| `POST /reader/chat` | Grounded chat over the published brochure: element chunks first, then pgvector + full-text + pg_trgm RRF; citations are real chunk ids; "Not specified in the source." detection; numbers checked against evidence. SSE `meta/token/citations/done` | real (qwen2.5) |
| `POST /chat` | MVP contract. If `session_id` is a reader-session UUID and `page_id` a page UUID → `/reader/chat`; otherwise MVP behaviour (`sim_ses_x` etc.) | real |
| `GET /analytics/{brochure_id}` | Totals + per published version (sessions, views, questions, unresolved, helpful rate, dwell) + per page (views, revisits, dwell, questions, unresolved, scroll reversals, friction signal, source friction from Furrow) + per-role engagement | real |
| `GET /stakeholders/personas`, `/priorities` | Default personas | real (static defaults) |
| `GET /evidence/chunks/{id}` | Chunk text, page, section | real |
| `POST /voice/transcribe`, `/voice/speak` | ML service when it is up, else a hosted OpenAI-compatible speech API (`VOICE_API_KEY`, `VOICE_BASE_URL`, `VOICE_PROVIDER=auto\|ml\|openai`) | real |
| `GET /voice/status` | `{provider: ml\|openai\|none, stt, tts}`; with `none` the web reader uses the browser's own speech recognition and synthesis | real |

## Real vs stubbed / limits (honest list)

- **PDF layout**: pypdf text per page. Docling (tables, reading order) is not installed, so
  tables inside PDFs arrive as text and `complex_table` findings only fire for DOCX tables.
  Scanned PDFs (no text layer) fail with a clear error; there is no OCR.
- **PPTX** is not supported locally (only via ml-service `/parse`, which isn't installed).
- **Rerank** (bge-reranker via ml-service) is not installed; retrieval skips it and retries
  after 5 minutes.
- **Translation** for non-English chat uses gemma3 + validators (code exists, untested live here).
- **Celery path** is kept (`JOB_BACKEND=celery`) but not exercised; job rows aren't updated
  from the worker.
- **Speed**: qwen2.5 7B at ~24 tok/s; analysis of a 16-page brochure takes a few minutes,
  generation ~30-60 s per page. Jobs run one at a time (`JOB_CONCURRENCY=1`).
- Personas are the five defaults; author-defined personas are not stored yet.
- The role overview page includes a "Not covered by the source document" callout listing
  gap requirements; it states an absence, so it is the one non-heading block without
  `source_chunk_ids`.

## Data model additions (migration `0002`)

`document_analyses` (one per document version: status/stage, doc type, cited summary, key
facts), `stakeholder_requirements`, `jobs`; `brochures.role`, `brochures.generation_error`;
`friction_findings.excerpt`, `.affected_roles`, `severity` → smallint 1-3; GIN trigram index on
`source_chunks.text`.

## Live workspace in the web (`/app/live`)

The web has a live workspace wired to these endpoints end to end, next to the demo simulation:

| Route | What it calls |
|---|---|
| `/app/live` | `GET /healthz`, `POST /documents` (upload), `GET /documents` (polls while extracting) |
| `/app/live/[docId]` | `/documents/{id}`, `/intelligence`, `/friction`, `/evidence/chunks/{id}`, `/stakeholders/personas`, `POST /generate {roles, keywords, max_pages, title}`, `/brochures` folder (polls while generating), `POST /analyse`, `POST /ingest` |
| `/app/live/brochures/[id]` | `GET /brochures/{id}`, `/versions`, `PATCH /pages/{page_id}` (shows `checks`), MVP `/rewrite` for AI edits, `POST /publish`, `GET /analytics/{id}` |
| `/b/[token]` | Public reader: `/share/{token}`, `/reader/sessions`, grounded `/chat`, `/reader/events`, `/reader/feedback`, voice (`/voice/*`, browser fallback) |

Run: Postgres (pgvector) + `uv run alembic upgrade head`, the API, and a model runtime (Ollama, or
`LLM_PROVIDER=openai` + `LLM_API_KEY` for a hosted model), then `pnpm dev` in `apps/web` and open
http://localhost:3000/app/live.

## Switching the web from simulation to the API

`apps/web/src/lib/api.ts` already targets these paths. Upload polling (`useIngest`,
`DocumentsHome`) matches the status lifecycle. To go live screen by screen:
1. Intelligence / Furrow tabs: `GET /documents/{id}/intelligence` and `/friction` (shapes above;
   finding `excerpt` can be highlighted verbatim in the chunk text from `/evidence/chunks/{id}`).
2. Generate dialog: `POST /documents/{id}/generate {roles, keywords}` then poll
   `GET /brochures/{id}` until `generation_status == "ready"` (or `GET /jobs/{job_id}`).
3. Brochure folder: `GET /documents/{id}/brochures`; preview a version with `?version=N`.
4. Studio: `PATCH .../pages/{page_id}` (show `checks`), chat edits via MVP `/rewrite`, then
   `POST /brochures/{id}/publish` → `share_url`.
5. Reader: `GET /share/{token}`, `POST /reader/sessions`, and keep calling `/chat` with the real
   session/page UUIDs: it upgrades to grounded retrieval automatically.
6. Analytics: `GET /analytics/{brochure_id}`.
