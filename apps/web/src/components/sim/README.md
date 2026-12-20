# LESS. product simulation — contracts for feature screens

The `/app/*` product is a pitch-ready simulation of LESS. for one use case:
**Meridian Multispeciality Hospital × ZenoHosp — AI Customer Support Automation Proposal** (fictional companies).
Everything a screen needs is in three places:

| What | Where |
| --- | --- |
| Domain types (blueprint §16) | `src/lib/sim/types.ts` |
| Immutable seed data + constants | `src/lib/sim/seed` (barrel), `src/lib/sim/constants.ts` |
| Mutable demo state (zustand, persisted) | `src/lib/sim/store.ts` |
| Reader fixture for `/b/northwind` | `src/lib/sim/reader-fixture.ts` |
| Pitch tour steps | `src/lib/sim/tour.ts` |
| UI primitives | `src/components/sim/ui` (barrel: `@/components/sim/ui`) |

## Route map

Ids: `DOC_ID = "northwind-proposal"`, `BROCHURE_ID = "northwind-proposal"`, `SHARE_TOKEN = "northwind"` (import them from `@/lib/sim/constants`; never hard-code).

| Route | Screen | Owner |
| --- | --- | --- |
| `/app` | Home: hero card, bring content in (upload + simulated connectors), activity | foundation |
| `/app/documents` | Documents list | documents agent |
| `/app/documents/[docId]` | Document overview (source viewer, key facts) | documents agent |
| `/app/documents/[docId]/intelligence` | Stakeholder requirements, gaps, conflicts, evidence | documents agent |
| `/app/documents/[docId]/friction` | Furrow source friction findings + treatments | documents agent |
| `/app/brochures` | Brochures list (optional — sidebar "Brochures" links to the Meridian studio) | studio agent |
| `/app/brochures/[brochureId]/studio` | Studio (manual + prompt edit, `?mode=prompt`) | studio agent |
| `/app/brochures/[brochureId]/publish` | One link, role entry links, access, languages | studio agent |
| `/app/brochures/[brochureId]/versions` | Version history + v1 ↔ v2 compare | studio agent |
| `/app/brochures/[brochureId]/analytics` | LESS Analytics + Furrow reader friction | analytics agent |
| `/app/brochures/[brochureId]/collective` | Collective intelligence → recommended actions | analytics agent |
| `/app/settings` | Workspace, privacy (local models), retention | foundation |
| `/b/[token]` | Public reader; `northwind` should use `getSimShare` + `createSimReaderBackend` | reader agent |
| `/documents`, `/studio/[id]` | Redirect into `/app/...` | foundation |

The `/app` layout provides the sidebar, top bar (breadcrumb + actions slot), and the pitch tour.
Pages render **only their content**: no outer padding container is needed — the layout gives a
`max-w-[1200px]` column with page padding. Full-bleed screens (Studio) can opt out by rendering
`<div className="-mx-4 -my-6 sm:-mx-8 sm:-my-8">` or by asking the foundation owner for a flag.

Breadcrumb labels come from the pathname automatically (doc/brochure ids map to their titles).
Add context buttons to the top bar with:

```tsx
import { TopBarActions, SimButton } from "@/components/sim/ui";
<TopBarActions><SimButton size="sm" variant="primary">Publish</SimButton></TopBarActions>
```

## Seed (import from `@/lib/sim/seed`)

- `SOURCE_DOCUMENT` (12 pages, sections, `keyFacts`), `SOURCE_CHUNKS` (38 source + 4 author-addendum chunks, `origin: "author_addendum"`), `CHUNKS_BY_ID`, `getChunk(id)`, `chunkLabel(id)` → `"p. 7 · 7.3 Usage"`, `citationFor(id)` / `citationsFor(ids)` → API `Citation`.
- `STAKEHOLDERS` (6 roles: `ceo cfo cto pm procurement ops`), `ROLE_LABEL`, `ROLE_IDS`, `roleFromLabel()`, `REQUIREMENTS` (18; `status` = source analysis, `afterRevision` = v2), `GAPS` (4), `CONFLICTS` (1 source, 2 stakeholder).
- `FRICTION_FINDINGS` (10; `category`, `severity` 1–3, `excerpt` is a substring of the chunk text, `treatment`, optional `suggestedRewrite`, `resolvedInVersion`), `FRICTION_CATEGORY_LABEL`.
- `SIM_BROCHURE`, `BROCHURE_V1` (8 pages), `BROCHURE_V2` (9 pages, live), `SEED_VERSIONS`, `toReaderBrochure(version)` → API `Brochure` for `BrochureRenderer`. Page ids are stable across versions (`pg_overview`, `pg_challenge`, `pg_solution`, `pg_architecture`, `pg_security` (v2 only), `pg_rollout`, `pg_pricing`, `pg_impact`, `pg_terms`). Pricing/terms blocks are `locked`.
- `SESSIONS` (6 in v1, 5 in v2), `QUESTIONS` (25 v1 + 9 v2; `citations` are chunk ids; `unresolved`, `feedback`).
- `ANALYTICS_V1`, `ANALYTICS_V2`, `ANALYTICS_BY_VERSION`, `buildAnalyticsSnapshot(...)` (recompute with live questions), `PAGE_BEHAVIOUR`. Counts are derived from sessions/questions so screens agree.
- `COLLECTIVE_INSIGHT`, `REWRITE_PROPOSALS` (3, with validation checks), `PUBLISH_SETTINGS`, `ACTIVITY`, `WORKSPACE`, `CONNECTORS`.
- Constants (also re-exported): `MONEY`, `OPS`, `DATES`, `YEAR1_TOTAL`, `SEATS_PER_YEAR`, `RECURRING_PER_YEAR`, `ANNUAL_SAVINGS_V2`, `PAYBACK_MONTHS`; formatters `inr()`, `inrCompact()`, `pct()`, `num()`, `fmtDate()`, `fmtDateTime()`, `fmtDuration()`.

**Rule:** never write a rupee amount literally — use `inr(MONEY.x)`. A test fails if a seed file contains `₹<digit>`.

Key numbers: licence ₹4,50,000/yr · implementation ₹1,20,000 · 60 seats × ₹1,200/agent/month (₹8,64,000/yr) · Year-1 ₹14,34,000 excl. GST · v2: 25,000 conversations/month included, ₹4 overage, payback 4.5 months · 10-week rollout (exec summary wrongly says 8 in v1).

## Store API (`@/lib/sim/store`)

The store holds **only deltas** over the seed; read through the merged hooks.

```ts
const hydrated = useSimHydrated();      // call in any client screen that shows persisted deltas
const docs = useDocuments();            // seed doc + uploads
const versions = useBrochureVersions(); // seed v1, v2 + saved versions (status reflects live version)
const live = useLiveVersion();
const { pages, isDraft } = useStudioPages();
const publish = usePublishSettings();
const questions = useReaderQuestions(BROCHURE_ID, 2); // seed (with feedback overrides) + live
const proposals = useRewriteProposals();
const findingStatus = useFindingStatus(); findingStatus("fr_usage_undefined") // "open" | "resolved" | "dismissed"

const s = useSimStore.getState(); // or useSimStore((s) => s.action)
s.addUpload({ filename, mimeType, sizeBytes, origin? }) → UploadedDocumentMeta (status "processing")
s.setUploadStatus(id, "analysed"); s.removeUpload(id)
s.connect("paperflite" | "google_drive" | "salesforce"); s.disconnect(id)   // simulated
s.ensureDraft(brochureId); s.updateDraftPage(brochureId, page, summary, via?); s.setDraftPages(...); s.discardDraft(...)
s.saveVersion(brochureId, label?) → new version number (draft); s.publishVersion(brochureId, n)
s.updatePublishSettings(brochureId, patch)
s.recordQuestion({...}); s.setQuestionFeedback(questionId, feedback)
s.applyRewrite(proposalId)  // writes `after` block into the draft, marks proposal applied + finding resolved
s.setRewriteStatus(id, status); s.setFindingStatus(id, status)
s.startTour(step?); s.stopTour(); s.setTourStep(n); s.setTourCardOpen(b)
s.resetDemo()               // back to seed (keeps tour state)
```

Persisted under localStorage `less-sim-v1` (bump `SIM_STORE_VERSION` if you change the shape).
`useSimHydrated()` rehydrates after mount and listens for `storage` events, so a question asked
in the reader tab appears in the analytics tab. Outside React, `await ensureSimHydrated()` before mutating.

## Reader fixture (`@/lib/sim/reader-fixture`)

`getSimShare(token)` → `ShareResponse | null` (v2 for `"northwind"`), `northwindShare`, `northwindShareV1`,
`createSimReaderBackend({ share?, live? })` → `ReaderBackend`: canned grounded answers with seed
citations (or live FastAPI `/chat` when `NEXT_PUBLIC_DEMO_LIVE=1`, grounded with the block's linked
source chunks via `simGroundingText`). Every question + feedback is recorded into the store.
Role labels in `share.roles` match `Page.role_tags` (`"CEO"`, `"CFO"`, `"CTO"`, `"Product Manager"`, `"Procurement"`, `"Operations"`). Role entry links use `?role=<roleId>`.

## UI primitives (`@/components/sim/ui`)

| Component | Use |
| --- | --- |
| `PageHeader` | `eyebrow`, `title`, `description`, `actions`, `meta` — top of every page |
| `Section` | white card with header (`title`, `description`, `actions`, `badge`), `flush` for tables |
| `StatTile` | KPI; `demo` adds the Demo data badge; `delta={{value, direction, good, label}}`; `tone="good" \| "bad"` colours the value |
| `DemoDataBadge` | **required** on every simulated metric / chart / reader-activity block |
| `SeverityPill` (1–3), `StatusPill` (addressed/partial/gap), `Pill` (neutral/accent/success/ink) | status |
| `RoleChip` | the only stakeholder chip: any role id (incl. landing ids like `dev`), no role = "All stakeholders"; `size="xs"` in tables |
| `EvidenceChip`, `EvidenceList` | `p. 7 · 7.3 Usage` chip; hover/focus shows the quote; dashed = author addendum |
| `EmptyState`, `ComingNext` | empty and placeholder states |
| `Dialog` | accessible modal (`title`, `description`, `footer`, `size`) |
| `Tabs` + `TabPanel` | accessible tabs, `variant="underline" \| "pill"` |
| `Table`, `THead`, `TBody`, `TR`, `TH`, `TD` | data tables (`align`, `numeric`, `interactive`) |
| `SimButton` | `variant`: primary (ink) · accent (orange, max one per screen) · outline · ghost · subtle; `size` sm/md/lg/icon; `asChild` for links |
| `TopBarActions` | portal page actions into the top bar |
| `surface`, `eyebrow`, `focusRing`… (tokens.ts) | class recipes |

## Visual rules (keep the product coherent)

1. **Calm and precise.** Canvas `bg-lx-canvas` (#F5FBFC); content on white cards (`Section`) with hairline `border-lx-line`, `rounded-xl`, no heavy shadows, no gradients.
2. **Type.** Ink `text-lx-ink` for content, `text-lx-muted` for secondary. Page title 24px semibold; section titles 14px semibold; body 13–14px. Numbers `tabular-nums`.
3. **Accent sparingly.** `bg-lx-accent` only for the single primary action of a screen; `text-lx-accent-ink` for small accent text (eyebrows, links). Never accent body text.
4. **Status colours.** Use `StatusPill` / `SeverityPill` — don't invent new reds/greens. Positive deltas emerald-700, negative `text-lx-accent-ink`.
5. **Honesty.** Simulated metrics carry `<DemoDataBadge/>`. Connectors other than upload say "Simulated connection". Friction signals are "signals, not proof of confusion". Distinguish *source fact* / *recommendation* / *missing information*. Fictional companies only; no third-party logos.
6. **Evidence everywhere.** Any claim derived from the source shows `EvidenceChip`s.
7. **Icons.** lucide-react, `size-4`, muted colour. Motion: subtle (`motion/react`, ≤200 ms, respect reduced motion).
8. **Responsive.** Must work at 390px: stack grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`), tables scroll horizontally inside `Table`.
