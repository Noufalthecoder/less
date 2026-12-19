# LESS.

One source. Every audience. Every medium. Continuous improvement.

LESS. turns business documents into editable, stakeholder-aware, interactive brochures with grounded chat and multilingual voice. It is fully open source and runs on local models.

## Layout

| Path | What |
|---|---|
| `apps/web` | Next.js: Studio editor, reader experience, dashboard |
| `apps/api` | FastAPI: documents, brochures, chat, analytics; Celery worker |
| `services/ml` | Native ML service: Docling, reranker, STT, TTS |
| `infra` | docker-compose, Caddy, launchd, scripts |
| `docs` | Product blueprint and tech stack |

## Local models (Ollama)

`qwen2.5:7b-instruct` · `gemma3:4b` · `llama3.2:3b` · `bge-m3` · `moondream`

See [docs/TECH_STACK.md](docs/TECH_STACK.md) and [infra/README.md](infra/README.md) to run it.
