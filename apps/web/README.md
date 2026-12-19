# @less/web

Next.js (App Router) frontend for LESS.: document upload, the Studio editor and the published reader with click-to-ask chat.

## Run

```bash
cp .env.example .env.local      # NEXT_PUBLIC_API_URL, default http://localhost:8000/api/v1
pnpm install                    # from the repo root
pnpm --filter @less/web dev     # http://localhost:3000
```

No backend? Open **/demo** (reader with a mocked chat stream) or **/studio/demo** (editor on the same fixture; saves are not persisted).

## Routes

| Route | What |
|---|---|
| `/` | Upload (`POST /documents`), document list with status, "Generate brochure" |
| `/studio/[brochureId]` | Page list, block reorder (dnd-kit), inline editing (TipTap), locked blocks, Save (`PATCH /brochures/{id}/pages/{page_id}`), Publish |
| `/b/[token]` | Published reader: role/priority/language picker, pages, left chat panel (bottom sheet on mobile) |
| `/demo` | Reader on `src/lib/fixtures/demo-brochure.ts` with a mock backend |

## Layout

- `src/lib/types.ts` — shared API contract (keep in sync with `apps/api`)
- `src/lib/api.ts` — typed fetch client + `streamChat` (SSE over fetch); `src/lib/sse.ts` — incremental SSE parser
- `src/components/brochure/` — the one renderer used by both reader and Studio (`BrochureRenderer`, `BlockRenderer`)
- `src/components/chat/` — chat panel + `useReaderChat` (keeps `conversation_id` across questions)

## Scripts

`dev` · `build` · `start` · `lint` · `typecheck` · `test` (Vitest + Testing Library)
