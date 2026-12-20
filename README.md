<p align="center">
  <img src="docs/assets/hero.svg" alt="LESS. One source. Every audience." width="100%">
</p>

<p align="center">
  <b>Turn business documents into live, interactive brochures,<br>with grounded, cited answers for every reader.</b>
</p>

<p align="center">
  <img alt="Open source" src="https://img.shields.io/badge/open%20source-100%25-3CC6D9?style=for-the-badge&labelColor=0A2540">
  <img alt="Runs locally" src="https://img.shields.io/badge/runs-on%20local%20models-0F9AB3?style=for-the-badge&labelColor=0A2540">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-web-FFFFFF?style=for-the-badge&logo=nextdotjs&logoColor=white&labelColor=0A2540">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-api-009688?style=for-the-badge&logo=fastapi&logoColor=white&labelColor=0A2540">
  <img alt="Ollama" src="https://img.shields.io/badge/Ollama-models-FF6B4A?style=for-the-badge&logoColor=white&labelColor=0A2540">
</p>

<p align="center">
  <a href="https://less-pink.vercel.app/"><img alt="Live demo" src="https://img.shields.io/badge/%E2%96%B6%20live%20demo-less--pink.vercel.app-FF6B4A?style=for-the-badge&labelColor=0A2540"></a>
</p>

<p align="center">
  <a href="https://less-pink.vercel.app/"><b>Live site</b></a> ·
  <a href="#-the-idea">The idea</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-one-source-every-audience">Audiences</a> ·
  <a href="#-what-is-inside">Features</a> ·
  <a href="#-under-the-hood">Architecture</a> ·
  <a href="#-run-it">Run it</a> ·
  <a href="#-docs">Docs</a>
</p>

<br>

## 💡 The idea

A proposal goes out. The **CEO** wants the business case. The **product manager** wants fit and gaps. The **engineer**
wants architecture and risk. They all get the same 40-page PDF, and each one hunts through it for the three pages
that matter to them.

**LESS.** reads the document once, understands it, and gives every reader their own way in:

- **One source of truth.** Every page, answer and voice reply stays grounded in the approved document.
- **Personal paths, same facts.** Each stakeholder sees what they need first, without the facts ever changing.
- **Evidence over invention.** Claims link back to the source passage. Missing information is flagged as missing, never guessed.
- **It gets better.** Reader behaviour shows where the content creates friction, so the next version is clearer.

> *Less content to navigate. More clarity to decide.*

<br>

## 🎬 See it

<p align="center">
  <a href="https://less-pink.vercel.app/">
    <img src="docs/assets/landing-hero.jpg" alt="The LESS. landing page, with a live 3D ocean" width="100%">
  </a>
  <br>
  <sub>Click the image to open the live site: <a href="https://less-pink.vercel.app/">less-pink.vercel.app</a></sub>
</p>

<br>

## 🔭 How it works

<p align="center">
  <img src="docs/assets/flow.svg" alt="Upload, understand, create, interact, then improve" width="100%">
</p>

| | Step | What happens |
|:-:|---|---|
| **01** | **Upload** | Drop in a PDF, DOCX, PPTX or plain text. Headings, tables, page numbers and source offsets are preserved, not flattened into one blob of text. |
| **02** | **Understand** | The intelligence engine extracts claims, numbers and dates, maps **evidence**, works out what each **stakeholder** needs, and flags **gaps** in the content. |
| **03** | **Create** | LESS. Studio generates a polished interactive brochure. Edit it by hand, or ask for changes in plain language. You approve what gets published. |
| **04** | **Interact** | Readers get one live link. They click anything to ask about it, get cited answers, and can use chat or voice in their own language. |
| **↺** | **Improve** | Helpful and unresolved signals flow back to the author. Furrow AI points at friction, you fix it, and republish. |

<br>

## 🎯 One source. Every audience.

<p align="center">
  <img src="docs/assets/lenses.svg" alt="One source document becomes three stakeholder journeys" width="100%">
</p>

The same approved facts are presented through different lenses. A CEO lands on **ROI, risk and timeline**. Product
lands on **scope, customer fit and gaps**. Engineering lands on **architecture, integrations and risk**. Everyone can
still ask anything, and every answer carries a citation back to the page it came from.

<br>

## 🧩 What is inside

| | Pillar | What it does |
|:-:|---|---|
| 🧠 | **LESS Intelligence** | Understands documents, maps evidence and stakeholders, and detects content gaps. |
| 🛠️ | **LESS Studio** | Generates the brochure, then lets you edit it visually, by prompt, or both. Versions, publishing and QR links included. |
| 💬 | **LESS Experience** | The reader side: personalised paths, click-to-ask chat, page-level voice and multilingual answers. |
| 🪴 | **Furrow AI** | Finds where sources and readers struggle, and recommends rewrites you can accept or reject. |
| 📈 | **LESS Analytics** | Engagement, stakeholder alignment, help rate and unresolved questions, in one place. |
| 🔌 | **LESS Connect** | File upload today. Google Drive, Paperflite and Salesforce connectors are planned. |

<br>

## ♻️ Every version teaches the next

<p align="center">
  <img src="docs/assets/loop.svg" alt="The continuous improvement loop" width="100%">
</p>

Most content is published once and never learns anything. In LESS. the loop never closes: what readers ask, where they
stall and which answers they mark unhelpful all flow back into Studio, so the next version is better than the last.

<br>

## 🏗️ Under the hood

<p align="center">
  <img src="docs/assets/architecture.svg" alt="LESS. architecture: web, API, ML service, local models and data" width="100%">
</p>

| Path | What |
|---|---|
| [`apps/web`](apps/web) | Next.js: Studio editor, reader experience, dashboard, landing page |
| [`apps/api`](apps/api) | FastAPI: documents, brochures, chat, analytics, plus a Celery worker |
| [`services/ml`](services/ml) | Native ML service: Docling parsing, reranker, speech-to-text, text-to-speech |
| [`infra`](infra) | docker-compose, Caddy, launchd, helper scripts |
| [`docs`](docs) | Product blueprint and tech stack |

### Local models, zero API bills

Everything runs on your own machine. No paid or proprietary API is required.

| Role | Model |
|---|---|
| Grounded answers, brochure generation, rewrites | `qwen2.5:7b-instruct` |
| Multilingual: question in, answer out | `gemma3:4b` |
| Fast classification and routing | `llama3.2:3b` |
| Embeddings and retrieval | `bge-m3` |
| Chart and image captions | `moondream` |

Answers are always reasoned in English over the English source, then translated and **validated** (numbers, currency,
dates and product names must survive) before anything is shown or spoken. If validation fails, the reader gets the
English answer with a note, never an unverified translation.

<br>

## 🚀 Run it

You need [pnpm](https://pnpm.io), [uv](https://docs.astral.sh/uv/), Docker and [Ollama](https://ollama.com).

```bash
# 1. One-time setup (checks deps, pulls models, creates .env and the database)
infra/scripts/bootstrap-mac.sh
$EDITOR .env                       # replace every change-me

# 2. Start the data services (Valkey + SeaweedFS) and print the native commands
infra/scripts/dev.sh
```

Then start the four processes it prints:

| Process | Command |
|---|---|
| ML service | `cd services/ml && uv sync && uv run uvicorn less_ml.main:app --host 127.0.0.1 --port 8100` |
| API | `cd apps/api && uv run uvicorn less_api.main:app --reload --port 8000` |
| Worker | `cd apps/api && uv run celery -A less_api.worker.celery_app worker --pool=threads` |
| Web | `pnpm install && pnpm --filter @less/web dev` |

Open **http://localhost:3000**, or try the hosted version at **[less-pink.vercel.app](https://less-pink.vercel.app/)**. Full details, the Linux server profile and backups are in [`infra/README.md`](infra/README.md).

<br>

## 📚 Docs

- [**Product blueprint**](docs/PRODUCT_BLUEPRINT.md): vision, features, user journeys and pricing
- [**Tech stack**](docs/TECH_STACK.md): every component, licence and measured model benchmark
- [**Infra guide**](infra/README.md): running on a Mac or a Linux server
- [**Backend notes**](apps/api/BACKEND.md): API design

<br>

<p align="center">
  <sub><b>LESS.</b> One source. Every audience. Every medium. Continuous improvement.</sub>
</p>
