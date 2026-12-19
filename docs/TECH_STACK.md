# LESS. — Technical Stack (100% open source, self-hosted, zero licence cost)

Status: v2 · 2026-12-19 · Target machine: Apple M1 Pro, 10 cores, 16 GB unified memory

## 1. Rules this stack follows

1. **OSI-approved licences for all software** (MIT / Apache-2.0 / BSD / PostgreSQL / MPL). The LLMs are the
   free models already installed on this laptop. Two of them (Gemma, Llama) are open-weight with custom
   licences; see §2. AGPL/GPL components are allowed only as separate
   services we don't modify or link (flagged ⚠).
2. **No paid or proprietary API is required.** Everything runs on this Mac.
3. **Same code runs on the Mac (dev/pilot) and on a Linux server (production).** Only the model
   runtime changes: Ollama on Apple Silicon → vLLM on a Linux GPU box. Both speak the OpenAI API.
4. **Models run natively, not in Docker.** Docker on macOS can't use the Metal GPU, so a model
   inside Docker runs 5–10× slower.

## 2. Measured on this Mac (Ollama 0.32.1, Q4_K_M, Metal)

Task: grounded pricing question with a JSON answer and evidence.

| Model | Licence | Gen speed | Correct? | Verdict |
|---|---|---|---|---|
| qwen2.5:7b-instruct | Apache-2.0 ✅ | 24 tok/s | ✅ English | **Primary LLM** |
| gemma3:4b | Gemma ToU ⚠ | 42 tok/s | ✅ | **Translation / multilingual** |
| llama3.2:3b | Llama licence ⚠ | 50 tok/s | ✅ (bool, not text) | **Fast classification** |
| bge-m3 | MIT ✅ | 16 chunks / 2.3 s, 1024-d | — | **Embeddings** |
| moondream | Apache-2.0 ✅ | — | — | Optional chart/image captions |

**Malayalam test (failed):**
- qwen2.5:7b answering directly in Malayalam was **factually wrong**: it said implementation was included.
- gemma3 answering directly got the fact right but slipped a Spanish word into the answer.
- English-reasoning → LLM translation got the fact right but translated "implementation" as "practicality" and slipped in a Russian word.

➡ **Decision:** always reason in English over the English source. Translate questions and answers with a
dedicated Indic model (IndicTrans2), not a general LLM. Then run a deterministic validator
(numbers/currency/dates preserved, no stray-script tokens) before showing or speaking the answer.

### Model roles — only the models already on this laptop (no new downloads)

| Role | Model | Why |
|---|---|---|
| Grounded answers, brochure generation, rewrites, structured JSON | **qwen2.5:7b-instruct** | Most complete, accurate English answers + evidence |
| Multilingual: question → English, English answer → reader's language | **gemma3:4b** | Only local model that got the Malayalam fact right; 42 tok/s |
| Fast classification: friction category, intent/routing, persona mapping | **llama3.2:3b** | Fastest (50 tok/s), fine for short labels |
| Embeddings (retrieval, semantic cache) | **bge-m3** | Multilingual, 1024-d |
| Image/chart captions during ingestion | **moondream** | Small vision model |

Multilingual safeguards (because gemma3 slipped a Spanish word into a Malayalam answer):
1. Always reason over the English source with qwen2.5. gemma3 only translates.
2. A code check confirms numbers, currency, dates and protected terms (product names, "INR") match the English answer.
3. A script check rejects stray Latin/Cyrillic words in Indic output, then retries once with temperature 0.
4. If it still fails, show the English answer with a "translation unavailable" note. Never show an unverified translation.

⚠ Licence note: gemma3 (Gemma Terms of Use) and llama3.2 (Llama Community Licence) are free open-weight
models, but their licences are not OSI-approved. They allow commercial use with conditions (Llama: attribution,
acceptable-use policy, 700M MAU cap). Kept by decision because they're already installed. They sit behind
the LiteLLM adapter, so swapping them later is a config change. IndicTrans2 (MIT) remains the
upgrade path if gemma3's translation quality isn't good enough.

## 3. Memory budget (16 GB)

| Item | Approx. RAM |
|---|---|
| macOS + IDE + browser | ~5–6 GB |
| qwen2.5:7b Q4 (4k ctx) — always loaded | ~5.0 GB |
| bge-m3 — always loaded | ~1.2 GB |
| gemma3:4b — on demand (non-English sessions) | ~3.4 GB |
| llama3.2:3b — on demand (batch classification) | ~2.0 GB |
| moondream — ingestion only | ~1.7 GB |
| bge-reranker-v2-m3 | ~0.6 GB |
| Whisper large-v3-turbo (whisper.cpp) | ~1.6 GB (load on demand) |
| Postgres + Valkey + SeaweedFS + API + worker | ~1.5 GB |

It's tight. Required settings: Docker Desktop VM memory **8 GB → 4 GB**,
`OLLAMA_MAX_LOADED_MODELS=2`, `OLLAMA_NUM_PARALLEL=2`, `OLLAMA_KEEP_ALIVE=10m`, `num_ctx=4096`.
qwen2.5 + bge-m3 stay resident. gemma3, llama3.2 and moondream swap in when needed (~3–5 s cold load).
Ingestion runs classification in batches so llama3.2 loads once per document, not once per chunk.

## 4. Stack

| Layer | Choice | Licence | Why |
|---|---|---|---|
| Web app | Next.js (App Router), TypeScript, Tailwind, shadcn/ui | MIT | SSR brochure links, one codebase for Studio/reader/dashboard |
| Editor | dnd-kit + TipTap (core only, no Pro) + grid layout | MIT | Responsive, selectable HTML blocks needed for click-to-ask |
| Brochure model | JSON pages → blocks → `source_chunk_ids`, one shared renderer | — | Facts kept separate from layout; preview = published |
| API | FastAPI, Pydantic v2, SQLAlchemy 2 (async), Alembic | MIT | Python ML ecosystem; validates structured LLM output |
| Jobs | Celery + **Valkey** | BSD | Long-running ingest/analyse/generate. Valkey because Redis is no longer BSD. Workers make **HTTP calls only** (no PyTorch in forked processes: fork + Metal crashes on macOS) |
| DB + vectors + search | PostgreSQL 17 + pgvector + built-in full-text search | PostgreSQL | One store for relational data, hybrid retrieval and analytics |
| Object storage | **SeaweedFS** (S3 API) | Apache-2.0 | MinIO community edition is in maintenance mode and AGPL; any S3 store works |
| Doc parsing | **Docling** | MIT | PDF/DOCX/PPTX with layout, tables, reading order, page numbers. Runs on MPS (avoids PyMuPDF's AGPL) |
| LLM runtime | **Ollama** (Mac, Metal) → **vLLM** (Linux GPU) | MIT / Apache | Same OpenAI-compatible endpoint, so production is a config change |
| LLM adapter | LiteLLM (SDK, OSS core) | MIT | Model routing: small vs. large model, local vs. server |
| LLMs (local, already installed) | qwen2.5:7b (answers/generation), gemma3:4b (translation), llama3.2:3b (classification), moondream (vision) | Apache / Gemma ToU / Llama / Apache | See §2 model roles |
| Embeddings | bge-m3 via Ollama | MIT | Multilingual, 1024-d, already pulled |
| Reranker | bge-reranker-v2-m3 (ml-service) | Apache-2.0 | Precision boost on a small candidate set |
| Translation | gemma3:4b + deterministic validators; IndicTrans2 (MIT) as the upgrade path | — | Uses an installed model; validators catch the §2 failures |
| STT | **whisper.cpp** large-v3-turbo (Metal); IndicConformer for Indic if Whisper is weak | MIT | faster-whisper can't use Metal (CTranslate2 is CPU-only on Mac) |
| TTS | **Kokoro-82M** (English, fast) + **Indic Parler-TTS** (Indian langs) | Apache-2.0 | Piper is now GPL and has weak Indic coverage |
| Auth | Better Auth (Next.js) → JWKS-verified in FastAPI | MIT | Self-hosted, SSO plugins later |
| Reverse proxy / TLS | Caddy | Apache-2.0 | Auto-HTTPS, simple config |
| LLM usage metrics | Own `llm_calls` table (tokens, latency, model, cache hit) + OpenTelemetry | — | Langfuse v3 needs ClickHouse, too heavy for 16 GB; add it on the server |
| Errors | GlitchTip | MIT | Sentry-compatible SDKs; Sentry itself is not OSI |
| Dashboards | Grafana + Prometheus | ⚠ AGPL / Apache | Unmodified, separate services |
| Tooling | pnpm + Turborepo, uv, Ruff, mypy, Biome, Vitest, Pytest, Playwright | MIT/Apache | Monorepo with types generated from OpenAPI |
| Public links from the Mac (optional) | cloudflared (installed) | Apache-2.0 client | ⚠ The tunnel *service* is free but not open source; self-host `frp` for fully OSS |

## 5. Process layout

```
             Caddy (TLS, :443)
               |            \
        Next.js web       FastAPI api ──── Postgres+pgvector (docker :5433)
                              |    \────── Valkey (docker)
                              |     \───── SeaweedFS S3 (docker)
                         Celery worker (HTTP calls only)
                              |
        ┌─────────────── native on macOS (Metal/MPS) ───────────────┐
        │ Ollama :11434      qwen2.5:7b · gemma3:4b · llama3.2:3b ·  │
        │                    bge-m3 · moondream                      │
        │ ml-service :8100   Docling · reranker · whisper.cpp ·      │
        │                    Kokoro · Indic Parler-TTS               │
        └────────────────────────────────────────────────────────────┘
```

`docker-compose.yml` runs the stateless and data services. Ollama and ml-service run natively
(launchd on the Mac, systemd + GPU containers on Linux).

## 6. Production-grade requirements

- Postgres: Alembic migrations, row-level `organisation_id` scoping, nightly `pg_dump` + WAL backups.
- Every LLM call: timeout, retry with backoff, structured output validated by Pydantic, max-token cap,
  logged to `llm_calls`.
- Deterministic validators (numbers, currency, dates, entities, script check) run after every
  rewrite/translation.
- Cache keys = `(doc_version, permission_scope, element_id, normalized_question, lang)`.
- Rate limiting per share-link and per IP; signed, expiring share tokens.
- CI: lint, type-check, unit tests, Playwright e2e, and a **grounded-QA eval set** (the §2 harness
  extended to ~100 questions, incl. Malayalam/Tamil/Hindi) gating model or prompt changes.
- Health checks + readiness probes for every service; OpenTelemetry traces across web → api → models.

## 7. Honest capacity limits of this Mac

~24 tok/s on one stream; a 150-token answer takes ~6–7 s, and concurrent readers queue behind it.
Good for development, demos and a pilot with a handful of simultaneous readers. For real
production, run the same images on an always-on Linux box with a 24 GB+ GPU and vLLM (it serves
many readers at once), or a Mac with 32–64 GB if you stay on Apple Silicon.
