# medraw feature test checklist (local)

How to use: after each phase, Claude Code runs the automated tests and ticks the
**Auto** items; you test the **Manual** items yourself in the browser and tick them.
"Two users" = two different browsers (e.g. Chrome + Edge, or normal + private window)
logged in as two different seeded users. All data is fake.

Status: `[ ]` not tested · `[x]` passed · `[!]` failed (add a note)

## Phase 0: Setup and mock login
- [x] Auto: Flyway applies V1 (`db/schema.sql`) on a fresh DB; Hibernate validate passes (`SchemaAndRlsTest`)
- [x] Auto: RLS test: with `app.org_id` = org A, rows of org B are invisible and cannot be inserted (`SchemaAndRlsTest`)
- [x] Auto: `audit_log` UPDATE/DELETE is rejected by the DB, for the app role and for the owner (`SchemaAndRlsTest`)
- [ ] Manual: `scripts/db-setup` works on this laptop; all three apps start with one command each (or all at once with `scripts/dev-run`)
- [ ] Manual: opening http://localhost:5173 needs no login; you get a guest name you can change (top right)
- [ ] Manual (UC-25 mock): dev login page at `/login` lists seeded users of 2 hospitals; logging in as consultant/intern/admin shows the right name and role; fake MFA code step works; logout works
- [ ] Manual: no network request leaves localhost (browser DevTools → Network: only localhost)

## Phase 1: One user, one board
- [ ] Manual (UC-01): home shows cases from the mock HMS; "New board" on a case creates a board linked to it; teaching board without a case also possible
- [ ] Manual (UC-03): pen, rectangle, ellipse, diamond, arrow (binds to shapes), line, text, sticky note all work; clean "architect" style by default
- [ ] Manual: refresh the page → board is exactly as left; status pill shows "All changes saved"
- [ ] Manual: stop the sync server → keep drawing → pill shows "Offline · N unsent" → start server → pill returns to "Saved"; DB shows new `board_updates` rows
- [ ] Manual: restart the backend while sync is up → nothing lost
- [x] Auto: binding unit tests (local→Yjs writes only changed fields; no echo loop; C1, C3, C6, C10; held gestures) (`web/src/board/binding.test.ts`)
- [x] Auto: browser test: draw, see "All changes saved", refresh, drawing still there, no request leaves localhost (`web/e2e/board.spec.ts`)
- [x] Auto: sync server stores deltas, acks saved, retries when the backend is down (N5), snapshot matches the log (`sync/test/sync.test.ts`)

## Phase 2: Real-time multi-user (UC-04, UC-08, UC-26)
- [ ] Manual: two users on one board see each other's edits in well under a second, with named coloured cursors and avatars
- [ ] Manual: user B sees user A's pen stroke appear while A is still drawing (ghost ink); final stroke stays after A lifts the pen
- [ ] Manual: undo in A's browser only undoes A's actions, never B's
- [ ] Manual (C1): A moves a shape while B changes its colour → both changes kept
- [ ] Manual (C3): A deletes a shape B is editing → stays deleted
- [ ] Manual (C4): both type in the same text box → "Dr X is typing" badge shown; one final text everywhere
- [ ] Manual (N1): turn off Wi-Fi/stop sync for A, both users edit, reconnect → both sets of edits merged, nothing lost
- [ ] Manual (N6): same user in two tabs → edits merge
- [ ] Manual (UC-26): viewer sees live changes but cannot edit; commenter can only comment; editor can draw; owner can manage members
- [x] Auto (P1): a viewer connection that sends updates is ignored by the server (`sync/test/sync.test.ts`)
- [x] Auto: internal sync API refuses every caller without the shared secret, including encoded paths and signed-in users (`InternalApiSecurityTest`)
- [ ] Auto (P2/P3): role revoked → socket closed; expired token refreshed without losing work
- [x] Auto: Playwright two-context tests so far: live edits both ways, undo only own actions, ghost ink, N1 offline merge, N6 two tabs
- [ ] Auto: Playwright two-context tests still to add: C2, C4, C5, C7, C8, C9, N4
- [x] Auto: `scripts/load-test 20 200`: 20 editors + 200 headless viewers, nothing dropped, p95 edit latency 57 ms locally (target < 300 ms)
- [x] Auto (N4): sync server restart loses nothing (`MEDRAW_RESILIENCE=1 npx playwright test e2e/resilience.spec.ts`)
- [ ] Auto: perf scripts still to add: 2,000 elements drawing ≥ 55 fps; 500-element board opens < 2 s; doc < 2 MB at 2,000 elements

## Phase 3: Release 1 complete
- [ ] Manual (UC-02): owner invites care-team members (from mock HMS care team); non-members cannot open the board
- [x] Auto (UC-05, images): an image dropped on a board reaches the other user; EXIF is removed before upload and the server refuses images that still carry it; the document holds only a reference; the same image twice is stored once (`web/e2e/images.spec.ts`, `ImageServiceTest`)
- [x] Auto (UC-05): scans larger than the 1440 px preview also keep a metadata-free full-resolution copy for export
- [x] Auto (N1): an image added offline stays visible, waits in a local queue (survives refresh), and uploads on reconnect
- [x] Auto (D8): a failed upload shows "Retry now"; a refused image shows the reason and "Try again"
- [ ] Manual (UC-05): add an X-ray with the image tool (toolbar, key 9), by paste, and by drag-and-drop; draw on top; open the board on http://localhost:5174 and see it there
- [ ] Manual (UC-05): check the stored file has no EXIF: `ls data/blobs/*/*/` then `exiftool <file>` (or `strings <file> | head`)
- [ ] Not built yet (UC-05): PDF pages (lab reports), DICOM files, and a tool to blur names burned into the picture (a reminder is shown instead)
- [ ] Manual (UC-06): comment on an element, reply in thread, resolve; @mention a user → message appears in `/dev/outbox`
- [ ] Manual (UC-07): history list shows auto + named versions; restore an older version; restore is itself undoable via history
- [ ] Manual (UC-09): export PNG and PDF; watermark shows viewer name and time
- [ ] Manual (UC-27): admin audit page lists open, edit, export, share, member changes with user and time
- [x] Auto (P5, part): after the owner deletes a board, the other person gets a notice on their next edit and nothing more is saved (`web/e2e/board.spec.ts`)
- [ ] Manual (P5): the notice should appear immediately (needs a backend → sync notification); admin can restore

## Phase 4: Teaching
- [ ] Manual (UC-10): new board from templates: case presentation, SOAP, differential diagnosis, problem list
- [ ] Manual (UC-11): ward-round/handover board with a task checklist that syncs
- [ ] Manual (UC-12): case conference board with members from 2 departments; decision recorded and visible in history
- [ ] Manual (UC-13/14): frames ordered as slides; presenter mode → followers' view follows; panning stops following until "Follow" is pressed
- [ ] Manual (UC-15): laser pointer and fading ink visible to all, not saved in history
- [ ] Manual (UC-16): load script with 200 viewer clients; presenter still smooth
- [ ] Manual (UC-17): hand pen to one intern (viewer → editor temporarily), then take it back
- [ ] Manual (UC-18): medical shape library (anatomy outlines, ECG grid, organ diagrams) loads from our server and is searchable
- [ ] Manual (UC-19): de-identified teaching copy has no case link, comments or image metadata
- [ ] Manual (UC-28): break-glass opens a board outside your team with a reason; it is logged and shows in admin review
- [ ] Manual (UC-29): retention rule per board type; expired boards soft-deleted by a scheduled job (testable with a short local period)
- [ ] Manual (UC-30): hospital admin manages departments, templates and policies

## Phase 5: 3D models (UC-33)
Built with Three.js; shared state through Yjs (stored view + pins in the element, live rotation over awareness).
Sample models are placeholders made from simple shapes (`cd web && npm run models`); real anatomy models come after a licence check.
- [x] Auto: insert a sample model, rotate it; the other user sees the rotation live while dragging and the saved view after release; it survives a refresh; no request leaves localhost (`web/e2e/model3d.spec.ts`)
- [x] Auto: a pinned label reaches the other user and keeps its model coordinates when the view is rotated or reset; undo is one step per action
- [x] Auto: import a `.glb` file and place it; the model box follows the board exactly through pan and zoom; a file that is not `.glb` is refused
- [x] Auto: an off-screen model frees its 3D context and returns with the same view; without WebGL a fallback shows the title and pinned labels
- [x] Auto: `.glb` upload is validated, stored once per hospital, and invisible to other hospitals (`ModelServiceTest`)
- [x] Auto: medical library from BodyParts3D (CC BY 4.0): 16 real-anatomy models with named structures, thumbnails, search in English/Hindi/Tamil, credit shown; hide structures for everyone; see-through view; hover names (`web/e2e/model3d.spec.ts`, `ModelServiceTest`, docs/MODEL-LIBRARY.md)
- [x] Auto: only the database owner can publish shared library models, and one without a licence is rejected
- [ ] Manual: press "3D model" in the top bar, add Heart, click it twice (select, then interact), drag to rotate, scroll to zoom
- [ ] Manual: open the same board on http://localhost:5174 and watch the rotation and pins arrive live
- [ ] Manual: press the pin button, click a spot on the model, type a label; rotate and check it stays on that spot
- [ ] Manual: "Import .glb" with your own model file (max 25 MB)
- [ ] Not built yet: export PNG/PDF showing the model's current view (waits for the export feature in Phase 3); the no-WebGL fallback shows labels but no still image

## Phase 6: Patient explanation
- [ ] Manual (UC-20): start a patient board from an anatomy or procedure template
- [ ] Manual (UC-21): tablet-size patient view (Chrome DevTools device mode) is simple and usable by touch
- [ ] Manual (UC-22): switch labels EN / HI / TA; Hindi and Tamil text renders correctly on canvas and in export
- [ ] Manual (UC-23): create expiring view-only link (default 7 days) and PDF; link "sent" appears in `/dev/outbox`; after revoke or expiry it is refused
- [ ] Manual (UC-24): a family member opens the link in another browser without login and sees the doctor draw live; cannot edit; no case boards ever open via public link

## Hardening pass (bug hunt, worst cases, efficiency)
- [x] Auto: a token refresh does not reload the board; undo history survives (`web/e2e/board.spec.ts`)
- [x] Auto: malformed or script-carrying elements written by a modified client are ignored by other clients
- [x] Auto: one user rotating a model while another pins a label keeps both (`binding.test.ts`); old boards upgrade
- [x] Auto: a board at its size limit turns read-only for everyone, with no retry storm (`sync/test/sync.test.ts`)
- [x] Auto: storage compaction keeps the current board and named versions; the app still cannot delete rows
- [x] Auto: uploads do not hold database connections; oversized JSON is refused before it is read
- [x] Auto: the internal sync API takes raw bytes; a snapshot always matches its sequence number
- [x] Auto: `MEDRAW_PERF=1 npx playwright test e2e/perf.spec.ts`: 2,000 elements, second user active: save 1.0 s, reopen 1.0 s, 60 fps drag, document 1,082 KB
- [x] Auto (P5): deleting a board tells everyone on it within seconds, without waiting for their next change (`board.spec.ts`, `sync.test.ts`, `HttpSyncNotifierTest`)
- [x] Auto: a refresh token whose reply was lost works again for 60 s, then not (`AuthFlowTest`, `session.test.ts`)
- [x] Auto: with `MEDRAW_ACCESS_CODE` set, guest sign-in needs the code; wrong codes lock the address out (`AuthFlowTest`, `board.spec.ts`)
- [ ] Manual: set `MEDRAW_ACCESS_CODE=some-long-phrase` in `.env`, restart, open the site in a private window: the code form appears once, then never again in that browser
- [ ] Manual: on an old tablet, rotate the brain and the skeleton models and check it stays smooth (not tested on real low-end hardware)

## Final pass (before going live)
- [ ] Every interface in CLAUDE.md section 6 has a mock that is used by default and a live stub with a TODO
- [ ] `grep` the web build for external URLs: none (no CDN, fonts or models from outside)
- [ ] All Auto tests green; performance pass marks met
