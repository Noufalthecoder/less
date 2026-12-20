# medraw — CLAUDE.md

Read this whole file and `PRODUCT.md` (what the app must achieve, all 33 use cases)
before writing code. This file is the source of truth for how to build it.
The design docs on claude.ai (links at the end) may not open from here; everything you
need is in this file, `PRODUCT.md`, `docs/FEATURE-CHECKLIST.md` and `db/schema.sql`.

## 1. What we are building

medraw is a real-time collaborative whiteboard for hospital case discussion.
Doctors, residents and interns open a board linked to a patient case and draw, annotate
X-rays/ECGs, comment and discuss together live (like Excalidraw/Miro, multi-user like
Canva). Later it is used for teaching (presenter mode, large audiences, 3D anatomy) and
for explaining things to patients (simple view, Hindi/Tamil labels, expiring links).

It belongs to ZenoHosp, a hospital software suite (HMS, pharmacy, ...). medraw will plug
into the ZenoHosp HMS for login and patient cases. Boards are treated as patient health
data (India DPDP Rules 2025). Production will be self-hosted in India.

**Right now we build and test everything locally on one laptop.** Every feature listed in
`docs/FEATURE-CHECKLIST.md` must be testable locally, with no internet services.

## 2. Hard rules

1. **No paid dependencies and no outside services.** Only free open-source libraries
   (MIT/Apache/BSD/PostgreSQL licence) bundled into our code. No SaaS, no external APIs,
   no CDNs (fonts, models, scripts are served from our own server), no telemetry.
   Never use tldraw (paid licence). If a feature seems to need a service, mock it (rule 2).
2. **Mock every future live integration behind an interface.** Anything that will be a
   hosted/organisation service later (SSO, HMS, file storage, email/SMS, PDF render,
   virus scan, TURN, AI) gets an interface in the code, a `Local*`/`Mock*` implementation
   used by the `local` profile, and a clearly marked stub for the `live` profile.
   Swapping to live must be config + one new class, never a rewrite. See section 6.
3. **Wrap Excalidraw, never fork it.** Use `@excalidraw/excalidraw` as an npm package and
   its public API (`onChange`, `updateScene`, `collaborators`, `updateLibrary`, `exportToBlob`...).
4. **Database changes go through Flyway migrations.** `db/schema.sql` is migration V1 as-is.
   Never edit an applied migration; add `V2__...sql`, `V3__...sql`. Hibernate runs with
   `ddl-auto=validate`, never `update`/`create`.
5. **No real patient data, ever, in this repo or local DB.** Seed data is fake.
6. **Git:** small commits, short one-line messages (e.g. `add board list api`).
   Do NOT add `Co-Authored-By` or any "generated/authored by Claude" lines to commits or PRs.
   Work on a branch per phase (`phase-0-setup`, `phase-1-board`, ...).
7. **Stop at the end of each phase.** Run the automated tests, then tell the user exactly
   which checklist items to test by hand and how. Wait for the user's go-ahead before the
   next phase.

## 3. Stack (locked)

| Layer | Choice | Notes |
|---|---|---|
| Web app | React + TypeScript + Vite | PWA-installable on tablets later |
| Board engine (2D) | `@excalidraw/excalidraw` (0.18.x, MIT) | Canvas 2D; wrapped, not forked |
| 3D models | `three` (MIT) | 3D models as elements ON the 2D board (UC-33), not a 3D canvas |
| Real-time sync | `yjs` CRDT + `y-indexeddb` (offline) + Yjs awareness (presence) | one `Y.Doc` per board |
| Sync server | `@hocuspocus/server` + `@hocuspocus/provider` (MIT), Node 22+ | WebSocket rooms; no DB access of its own (see 4.3) |
| API backend | Java 21 + Spring Boot (latest stable) + Spring Data JPA / Hibernate | owns the database |
| DB migrations | Flyway (Apache 2.0) | V1 = `db/schema.sql` |
| Database | PostgreSQL 16+ installed on this laptop | no Docker required |
| File storage | local folder via `BlobStorage` interface | MinIO later (section 6) |
| Tests | JUnit 5 + Spring Boot Test (against local `medraw_test` DB), Vitest, Playwright | Playwright drives multi-user tests with several browser contexts |
| PDF export | client side: Excalidraw `exportToBlob`/`exportToSvg` + `pdf-lib` (MIT) | behind `ExportRenderer` |
| Fonts | Inter + Noto Sans (Latin, Devanagari, Tamil), bundled as files | needed for Hindi/Tamil text on canvas |

Not chosen (do not suggest): Flutter, PixiJS, a custom WebGL engine, Three.js as the
board engine, tldraw, Firebase/Supabase/Liveblocks or any hosted realtime service.

## 4. Architecture

```
web/  (browser)   Excalidraw ⇄ Yjs binding ⇄ Y.Doc ⇄ y-indexeddb (offline copy)
                  Three.js overlays for 3D model elements
      │ WebSocket (board content + presence)        │ REST /api/* with JWT
      ▼                                             ▼
sync/ (Node)      Hocuspocus rooms ── HTTP + secret ──▶ backend/ (Spring Boot)
                  auth hook, persistence hook            /internal/sync/*, /api/*
                                                         mocks: SSO, HMS, blobs, notifier...
                                                              │ JDBC (Hibernate)      │ files
                                                              ▼                       ▼
                                                         PostgreSQL (medraw)      ./data/blobs
```

Ports (local): web `5173`, backend `8080`, sync `1234`, Postgres `5432`.

### 4.1 Repo layout (create it in Phase 0)

```
/CLAUDE.md
/PRODUCT.md                      vision, users, every feature by release, out of scope
/db/schema.sql                   ER v1, copied into backend migrations as V1
/docs/FEATURE-CHECKLIST.md       manual + automated test list per phase
/backend/                        Spring Boot (Maven wrapper), package com.zenohosp.medraw
   .../integration/{auth,hms,storage,notify,export,scan}/  interfaces + Local/Mock + Live stubs
   src/main/resources/db/migration/V1__schema.sql, V2__..., R__dev_seed.sql (local only)
/sync/                           Hocuspocus server (TypeScript)
/web/                            React + Vite + Excalidraw app
/web/public/models/              local 3D models (.glb)
/web/public/fonts/               bundled fonts
/scripts/                        db-setup, dev-run, load-test scripts
/data/                           local blobs (git-ignored)
```

### 4.2 Database

- Use `db/schema.sql` (11 tables: orgs, users, cases, boards, board_members, board_updates,
  board_versions, comments, assets, share_links, audit_log). Read its header comments.
- Two DB roles: `medraw_owner` (runs Flyway, owns tables) and `medraw_app` (the app;
  non-owner so row-level security applies). `scripts/db-setup` creates roles + `medraw`
  and `medraw_test` databases.
- **RLS:** every request/transaction must `SET LOCAL app.org_id = '<org uuid>'` before
  touching tenant tables. Do this in one place (a transaction-scoped hook / `TenantContext`),
  never by hand in services. Write a test proving org A cannot read org B's rows.
- Postgres enums map with Hibernate `@JdbcTypeCode(SqlTypes.NAMED_ENUM)`; `bytea` → `byte[]`,
  `text[]` → `String[]`, `jsonb` → `@JdbcTypeCode(SqlTypes.JSON)`, `inet` → String with a
  custom type or native query.
- `audit_log` is append-only (DB trigger blocks UPDATE/DELETE). Insert only.
- Columns the use cases need but V1 lacks (e.g. board type case/teaching/patient,
  templates, break-glass grants, retention policy, notification outbox, departments)
  are added in later migrations, in the phase that needs them.
- Patient identity stays in HMS. medraw stores only `hms_*_ref` ids. No patient names
  in medraw tables; the UI fetches display names from `HmsClient` at runtime.

### 4.3 Sync server and persistence

- Hocuspocus has **no DB connection**. It calls the backend's internal API with a shared
  secret header (`X-Internal-Secret`, from `.env`):
  - `POST /internal/sync/authorize {token, boardId}` → `{userId, orgId, access}` or 403.
    `viewer`/`commenter` connections are read-only (`connection.readOnly = true`).
  - `GET /internal/sync/boards/{id}/state` → latest `board_versions.snapshot` + all
    `board_updates` with `seq > upto_seq`, merged into one Yjs update.
  - `POST /internal/sync/boards/{id}/updates {userId, update}` → appends one
    `board_updates` row (seq from `boards.last_seq`, in one transaction), returns seq.
- In `onStoreDocument` (debounce ~300 ms, maxDebounce ~1 s) send only the delta since
  the last stored state vector. After the backend confirms, broadcast a stateless
  `saved` message with the server state vector. The client shows **"All changes saved"**
  only when that covers its own state ("saved means saved").
- Compaction: every 500 updates or 10 minutes the backend writes a `board_versions` row
  (`kind=auto`, `upto_seq`). Manual versions (`kind=manual`, with label) from the UI.
- Reconnect: provider uses exponential backoff (1 s → 30 s, jitter). Yjs state-vector
  exchange sends only what is missing.
- Server sends a required client schema version on connect; older clients go read-only
  with "refresh to update" (N8).

### 4.4 Yjs binding (medraw's own code — the core of the app; test it heavily)

Document layout per board:
```
Y.Doc
├── elements : Y.Map<elementId, Y.Map<field, value>>   one nested map per Excalidraw element
├── files    : Y.Map<fileId, {mime, size, assetId}>    metadata only; image bytes NEVER in Yjs
├── frames   : Y.Array<frameId>                        slide order for presenter mode
└── meta     : Y.Map                                    title, default style, templateId, schemaVersion
Awareness (never stored): userId, name, colour, cursor (scene coords), selectedIds,
                          viewport, isPresenter, ghostStroke, model3dCamera (while dragging)
```
Rules:
- One key per element field. **`version`, `versionNonce`, `updated` are NOT stored** in Yjs;
  each device derives them locally when applying a change.
- `points`, `pressures`, `boundElements`, `customData` are stored as whole values (one key).
- Local → Yjs: on Excalidraw `onChange`, skip elements whose `version` equals the last
  synced version (O(1)); for changed ones diff fields and write only differing keys, all
  in ONE `doc.transact(fn, LOCAL_ORIGIN)` (an arrow + two bound shapes = one atomic update).
- Yjs → local: observe deep changes with origin ≠ LOCAL; rebuild only touched elements,
  give them a fresh local `version`/`versionNonce`, record that as synced (prevents echo),
  then `updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER })` so undo
  only reverts the user's own actions.
- While the user is mid-gesture on an element (drag/resize/typing), hold remote changes to
  that element until pointerup/blur, then apply.
- In-progress freehand strokes stream over awareness as a ghost stroke; only the finished
  stroke is written to the doc on pointerup (one history entry per stroke). Simplify very
  long strokes before writing (D4). `pointercancel` commits the stroke (D5).
- Sort by `(index, id)` everywhere for z-order. Don't write back index repairs or arrow
  binding recalculations that Excalidraw computes locally after a remote change, unless
  the user actually did that action (prevents ping-pong; C5, C6).
- Presence sent at most every 50–100 ms; awareness entries expire after 30 s.
- Default style "architect" (`roughness: 0`) for clinical boards; sketchy allowed on teaching boards.
- Store `authorId` and clinical tags in `customData`.

### 4.5 Expected behaviour on conflicts and failures (write tests for these)

| # | Case | Required outcome |
|---|---|---|
| C1 | A moves a shape while B recolours it | both kept (x/y from A, colour from B) |
| C2 | A and B drag the same shape | each sees own drag live; after both release one final x/y on every device |
| C3 | A deletes while B edits | stays deleted; restore from history brings back B's edit |
| C4 | A and B type in the same text box | last write wins for the box; "Dr X is typing" soft-lock badge from awareness |
| C5 | Two moves rewrite one bound arrow | one wins; clients re-run binding locally; no ping-pong writes |
| C6 | Same z-index generated twice | identical order everywhere via (index, id) |
| C7 | A groups shapes B is moving | group forms, B's move stands |
| C8 | A undoes after B edited same shape | undo restores only A's fields; B's work stays |
| C9 | Shape dropped into frame being deleted | shape stays visible (treated as frameless) |
| C10 | 1,000 shapes pasted | one transaction, one update, one repaint remotely |
| D1/D2 | palm on tablet / two fingers | touch ignored while pen active / pinch = zoom-pan |
| D6 | connection drops mid-stroke | stroke commits locally; appears for others on reconnect |
| D7 | Hindi/Tamil via IME | native textarea; Noto fonts render glyphs |
| D8 | image upload fails | element shows placeholder, `status:error`, retry action |
| D9 | same image pasted twice | same SHA-256 fileId, stored once |
| N1 | offline for seconds or hours | keep drawing; banner "Offline · N unsent changes"; merge on reconnect |
| N4 | sync server restarts | clients reconnect with backoff; nothing lost |
| N5 | Postgres down | no "saved" ack; UI shows "not saved yet"; nothing discarded |
| N6 | same user in two tabs | merge like two users |
| P1 | viewer's modified client sends edits | server drops them; nobody else affected |
| P2 | role revoked while connected | socket closed; local copy read-only, cache cleared next start |
| P3 | token expires mid-session | provider refreshes token without losing document |
| P4 | share link expired/revoked | refused; no cached data for link users |
| P5 | board deleted while others edit | others disconnected with notice; soft delete, restorable |

### 4.6 3D models (UC-33)

- A 3D model is one Excalidraw `embeddable`-style element whose `customData` holds
  `{ kind:'model3d', modelId, camera:{position,target,zoom}, pins:[{id, point:[x,y,z] in model coords, label, authorId}] }`.
- A Three.js WebGL canvas is positioned over the element's box and follows pan/zoom.
  Only on-screen models are live; off-screen ones show a cached still image.
- Rotation while dragging streams over awareness; written to the element once on release.
- Click → raycast to surface → pin in model coordinates (stays attached as anyone rotates).
- Models are `.glb` files served from our own server (`web/public/models/` locally, asset
  storage later). For local testing create simple placeholder models (e.g. generated from
  Three.js primitives via a script) — real anatomy models come later after licence check.
- Export uses the current camera view as a still image. No WebGL → still image + pins as text.

### 4.7 UI notes (from the approved prototype)

Screens: (1) home / case list, (2) live case board, (3) presenter mode, (4) patient tablet view.
- Look: Inter font, teal accent `#0B6E78`, navy ink `#0F1B2D`, clean white canvas.
- Home: cases from HMS (mock) with patient ref, ward/bed, board count; "New board" per case;
  separate teaching boards list.
- Board: Excalidraw toolbar + medraw side panel (comments, history, members/share);
  avatars of people online; live named cursors; status pill: Saved / Saving / Offline · N unsent / Not saved yet;
  medical shape library; "Follow presenter" button.
- Presenter: frames as slides, next/prev, laser pointer, everyone follows; viewers count.
- Patient view: big simple controls, no comments/history, language switch EN / HI / TA
  (Hindi/Tamil strings are drafts that need native review; keep them in i18n files).

## 5. Phases

Build in order. Each phase ends with: automated tests green → update
`docs/FEATURE-CHECKLIST.md` → tell the user what to test by hand → wait.

| Phase | Goal | Use cases |
|---|---|---|
| 0 | Scaffold: three apps, DB roles, Flyway V1, fake seed data, mock login, all interfaces | UC-25 (mock) |
| 1 | One user, one board: case list from mock HMS, create board, draw, persists via Yjs + sync + Postgres, survives refresh/offline | UC-01, UC-03, UC-08 (single user) |
| 2 | Real-time multi-user: binding, presence, ghost ink, roles enforced on server, offline merge, all C/N/P cases | UC-04, UC-08, UC-26 |
| 3 | Release 1 complete: invite/care team, images & PDFs, comments + @mentions, version history/restore, export PNG/PDF with watermark, audit log | UC-02, UC-05, UC-06, UC-07, UC-09, UC-27 |
| 4 | Teaching: templates, ward-round board, case conference, frames → slides, presenter mode, laser/fading ink, 200 viewers, hand over pen, medical shape library, de-identified copy, break-glass, retention, admin | UC-10..UC-19, UC-28, UC-29, UC-30 |
| 5 | 3D models on the board | UC-33 |
| 6 | Patient explanation: anatomy/procedure templates, tablet view, EN/HI/TA labels, expiring view-only link + PDF, family joins by link | UC-20..UC-24 |
| — | Not now: in-board voice/video (UC-31, would need TURN), AI case summary (UC-32, would need a model service). Only leave interfaces. |

Performance pass marks (check in Phase 2 and again at the end; write a script for each):
board with 500 elements opens < 2 s (cached); 60 fps drawing at 2,000 elements;
edit visible to another browser < 300 ms locally; 20 concurrent editors; 200 viewers
(headless Yjs clients from `scripts/load-test`); Yjs doc < 2 MB per board (images excluded);
8 hours offline without loss (simulate with a large offline batch).

## 6. Mocks now → live later

Spring profile `local` (default) uses the mock; `live` uses the real one. Web reads the
same via `VITE_*` env. Each mock must behave like the real thing (same inputs/outputs,
same errors), so swapping is config only.

| Interface | Local implementation now | Live later |
|---|---|---|
| `IdentityProvider` (SSO + MFA) | Dev login page listing seeded users (admin, consultant, resident, intern, staff, two orgs); backend issues a JWT signed with a local key; fake 6-digit MFA code shown on screen | ZenoHosp SSO via OIDC (Spring Security OAuth2 resource server); only issuer/JWKS config changes |
| `HmsClient` (cases, patient display names, care teams) | JSON fixtures in `backend/src/main/resources/mock-hms/` with fake patients | ZenoHosp HMS REST API |
| `BlobStorage` (images, PDFs, .glb) | Local folder `./data/blobs/`, keyed by sha256 | Self-hosted MinIO (S3 API) |
| `Notifier` (@mentions, share link to patient by SMS/WhatsApp/email) | Writes to a `notification_outbox` table; dev page `/dev/outbox` shows messages | Hospital SMTP / SMS gateway |
| `ExportRenderer` (PDF) | Client-side `pdf-lib` from Excalidraw export | Headless-browser renderer on server if needed |
| `FileScanner` (virus/malware) | Always "clean", logs the call | ClamAV (self-hosted) |
| `MetadataStripper` | Real: strip EXIF in the browser before upload (canvas re-encode) | same |
| `RealtimeTransport` fallback | WebSocket only locally; stub for long-polling | HTTPS long-poll fallback for hospital proxies (N3) |
| `TurnConfig`, `CaseSummarizer` | Interfaces only (UC-31, UC-32 later) | self-hosted coturn / self-hosted model |

## 7. Running locally (keep this section updated as you build)

Prereqs: JDK 21, Node 22+ (this laptop: `nvm use 24`), PostgreSQL 16+ running locally, Git.
Maven is not needed (the backend uses `./mvnw`).

```
scripts/db-setup        # once: roles + medraw + medraw_test DBs, writes .env with random local secrets
scripts/dev-run         # starts backend :8080, sync :1234, web :5173 and :5174 (logs in data/logs/)
scripts/dev-stop        # stops all three
```
Or one terminal each:
```
cd backend && ./mvnw spring-boot:run          # :8080, runs Flyway, loads dev seed
cd sync && npm i && npm run dev               # :1234
cd web && npm i && npm run dev                # :5173
```
Open http://localhost:5173. There is no login: each browser gets a guest identity
automatically (name editable from the chip at the top right). The seeded-user dev login
with fake MFA is at `/login`; the mock notification outbox is at `/dev/outbox`.

Tests:
```
cd backend && ./mvnw test                     # JUnit against medraw_test (Flyway clean + migrate each run)
cd sync && npm test                           # Vitest against an in-memory fake backend
cd web && npm test                            # Vitest: binding, sync status, ghost ink
cd web && npx playwright test                 # browser tests; needs scripts/dev-run running
```

Decisions taken with the user (override the sections above where they differ):
- Look follows the ZenoHosp HMS design system: Lexend font, `--hms-*` tokens and `.hms-*`
  classes (`web/src/styles/`), with the medraw teal accent. No inline CSS in JSX.
- Backend matches HMS: Spring Boot 3.4.3, Java 21, jjwt, Lombok, Flyway.
- First cut has no sign-up or onboarding: any user of the same hospital can open and edit a
  board; an explicit `board_members` role still wins and is enforced on the server.
- Work is committed straight to `main`.

3D models (Phase 5, built): a model is an Excalidraw `embeddable` element with link
`medraw-model3d:<modelId>` and `customData` as in 4.6. `validateEmbeddable` accepts only that
link, so no outside site can be embedded. Code is in `web/src/model3d/`; uploads go through
`POST /api/models` (.glb only, 25 MB, stored once per hospital) and are read from
`GET /api/assets/{id}/content`. Sample models: `cd web && npm run models`.

Medical model library (built): see `docs/MODEL-LIBRARY.md`. Real anatomy from BodyParts3D (CC BY 4.0),
built by `web/scripts/model-library/` and published as shared `assets` rows (`org_id IS NULL`) plus bucket
objects. The viewer (`web/src/model3d/ModelStage.ts`) uses image-based lighting, neutral tone mapping and
ambient occlusion, and decodes Draco / Meshopt / KTX2 with decoders served from our own origin.

Hardening pass (2026-12-11), where the code now differs from the sections above:
- 4.3: the sync server sends updates and snapshots to the backend as raw bytes (`application/octet-stream`),
  not base64 in JSON. A board is capped at 16 MB (it turns read-only and says so) and one message at 4 MB.
  Storage is compacted after each automatic snapshot by `medraw_compact_board` (V6): the newest 30 automatic
  versions and every named version are kept.
- 4.4: `customData` is stored one Yjs key per entry (`customData.camera`, `customData.pin:<id>`), so two
  people changing different entries of one element both keep their change. Remote elements are validated
  (`web/src/board/sanitize.ts`) before they reach Excalidraw; unknown types such as `iframe` are dropped.
  Remote changes are applied in batches (one scene update per ~16 ms).
- Uploads never hold a database connection during the bucket transfer; at most 2 are in memory at once.
- The dev login needs `MEDRAW_DEV_LOGIN=true` (set by `scripts/db-setup` on a laptop, never on a server).
- 4.3: the backend also calls the sync server, once: `POST {MEDRAW_SYNC_URL}/internal/boards/{id}/gone` with the
  shared secret when a board is deleted (`SyncNotifier`), so everyone on it is told at once (P5). Best effort; if
  the call is lost they still find out at their next change.
- A used refresh token stays valid for 60 s (`REFRESH_GRACE_SECONDS`), so a lost reply does not sign anyone out.
- Optional shared access code: set `MEDRAW_ACCESS_CODE` and a browser must enter it once before it gets a guest
  identity (`AccessCodeGate`); ten wrong codes lock an address out for ten minutes. Empty (default) = open.

Images (UC-05, built): Excalidraw's image tool, paste and drop. `generateIdForFile` returns the
SHA-256 of the picked file (D9). `web/src/board/imageSync.ts` strips metadata by canvas re-encode
(`integrations/metadataStripper.ts`), queues the upload in IndexedDB (`uploadQueue.ts`), posts to
`POST /api/boards/{id}/images`, then writes `{mime, size, assetId, width, height, originalAssetId?}`
into `doc.files`. Other clients download from `GET /api/assets/{id}/content`. The backend
(`ImageInspector`) accepts only PNG/JPEG/WebP and rejects files that still contain EXIF/XMP/IPTC/text
blocks. Excalidraw scales the board copy to 1440 px; larger originals are uploaded as a second asset.

Deployment (VPS + Supabase, modelled on HMS): see `docs/DEPLOY.md`. Storage is chosen by
`medraw.storage.kind` (`local` folder or `s3` bucket), the schema by `MEDRAW_DB_SCHEMA`
(default `public` locally, `medraw` on hosted Postgres), the pool by `MEDRAW_DB_POOL_SIZE`.

Secrets and local config go in the git-ignored root `.env`; `.env.example` is committed.
The web app talks only to its own origin (Vite proxies `/api` and `/sync`).
Multi-user testing: open the same board URL on http://localhost:5173 and http://localhost:5174.
Each port is a separate origin, so each gets its own guest user in one browser. Two different
browsers (or a normal + private window) on one port work too.

## 8. Reference docs (may need claude.ai login; this file already contains what matters)

- Technical design (33 use cases, stack, security, targets): https://claude.ai/artifact/E5HuvDoRnDD4hSDgka3fWf
- Draw/render/sync explainer (edge cases C/D/R/N/P): https://claude.ai/artifact/SP3p2obvuabmSQ9fJ7XmeE
- Clickable UI prototype: https://claude.ai/artifact/QHa3WZ2d6eAU19NNYjMMZG
