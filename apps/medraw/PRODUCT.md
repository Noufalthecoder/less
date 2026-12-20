# medraw — product description

This file says **what medraw is for and what it must do**. `CLAUDE.md` says **how** to
build it. When they seem to disagree, ask the user. All data mentioned here is fake while
we build locally.

## 1. Vision

Clinical teams explain cases to each other by drawing: on a whiteboard in the ward, on the
back of a case sheet, on a printed X-ray. That drawing is lost after the round, can't be
shared with the consultant who wasn't there, and has no link to the patient record.

**medraw is a shared, live whiteboard built into ZenoHosp, where a hospital team draws,
annotates scans and discusses a patient case together in real time, from any device, and
the discussion is kept with the case.** The same board is then used to teach interns and,
later, to explain a diagnosis or procedure to the patient and family in their own language.

What success looks like:
- A consultant opens the board for "Bed 12, post-op review" from the HMS, and three
  residents on tablets and a PG on a laptop are drawing on the same X-ray within seconds.
- Nobody loses work when the ward Wi-Fi drops.
- Faculty run a teaching session for 200 interns from one board, with a 3D heart model.
- A doctor explains a knee surgery to a patient in Tamil on a tablet and sends the family
  a link that expires in a week.
- Every open, edit, export and share is auditable, and patient data never leaves the
  hospital's own servers in India.

## 2. Principles

1. **Clinical first.** Clean lines by default, fast to open from a case, works on an old
   ward tablet with a finger or stylus.
2. **Never lose an edit.** Offline keeps working; "Saved" means stored on the server.
3. **Patient data stays in-house.** Self-hosted, no outside services, no CDNs, no vendor
   sees data. Patient identity stays in HMS; medraw keeps only references.
4. **Free and open source.** No paid licences.
5. **Plugs into ZenoHosp.** Login, cases and care teams come from HMS. Until that is
   available, realistic mocks stand in for it.

## 3. Users

| User | Who | What they need from medraw |
|---|---|---|
| Consultant | Senior doctor who owns the case | Start a board from a case, invite the team, decide, export to the record, control access |
| Resident / PG | Doing day-to-day care | Upload and annotate X-rays, ECGs, wound photos, labs; discuss with seniors; draw on ward rounds |
| Intern | Learning | Follow teaching sessions, answer on the board when handed the pen, view case boards they are allowed to see |
| Faculty | Teaches interns | Slides from frames, presenter mode, laser pointer, 3D anatomy, de-identified teaching copies |
| Nurse / staff | Ward team | Ward-round and handover checklists, view boards |
| Patient and family | Non-clinical, many languages | Simple view, big controls, own language, view-only link that expires, PDF to keep |
| Hospital admin | IT / medical records | Manage departments, templates, policies, retention, review audit and break-glass |
| Compliance officer | Privacy / DPDP | Audit trail, data location, retention and erasure |

## 4. What a board is

A board is an infinite canvas. It holds freehand ink, shapes, arrows, text, sticky notes,
images (X-ray, ECG, photos, PDF pages), frames (used as slides), medical shapes and 3D
anatomy models. Each board is one of three kinds:

- **Case board**: linked to one patient case in HMS. Access follows the HMS care team.
  Contains patient data.
- **Teaching board**: no patient link. May be a de-identified copy of a case board.
- **Patient board**: used to explain to a patient; can be shared by expiring link.

Everyone on a board sees the same content live, with each person's named cursor. Each
person can look at a different part of the board unless they follow a presenter.

## 5. Features by release

Release 1 is the first usable version for case discussion. Release 2 adds teaching and
3D. Release 3 adds patient explanation. "Later" is after the first year. For the local
build, `CLAUDE.md` maps these to build phases 0 to 6.

### Release 1: case discussion (core)

| ID | Feature | Who | What it means in practice |
|---|---|---|---|
| UC-01 | Create a board linked to a patient case from HMS | Consultant, resident | Pick a case from the list (patient ref, ward/bed), press New board. A case can have several boards. |
| UC-02 | Invite care-team members; access follows HMS care team | Consultant | Care-team members get access automatically; owner can add others with a role. Removing someone cuts access at once, even mid-session. |
| UC-03 | Draw freehand, shapes, arrows, text, sticky notes | Editors | Pen with pressure on stylus; palm rejection; arrows stick to shapes; text in any language including Hindi and Tamil. |
| UC-04 | Several people edit the same board live, with names on cursors | Editors | Others' edits appear in well under a second; you see ink as it is drawn; avatars of who is online; "Dr X is typing" when two people touch the same text. |
| UC-05 | Upload and annotate images: X-ray, ECG, wound photo, lab report PDF | Residents, interns | Paste, drop or upload. Hidden metadata (EXIF, DICOM tags) stripped before upload; prompt to blur names. Large scans shown as preview, full resolution on export. Same image stored once. |
| UC-06 | Threaded comments and @mentions on any element | All | Comment on a shape or the board, reply, resolve. @mention notifies the person. |
| UC-07 | Version history: view and restore earlier states | Owner | Automatic versions plus named ones ("Before consultant review"). Restore never deletes history. |
| UC-08 | Keep drawing offline and sync on reconnect | Editors | Banner "Offline · N unsent changes"; drawing continues for hours; everything merges on reconnect. |
| UC-09 | Export to PDF/PNG and attach to the patient record | Consultant | Watermarked with viewer name and time; logged. |
| UC-25 | Sign in with ZenoHosp SSO and MFA | All staff | One login with HMS; 15-minute idle lock on shared PCs. (Mocked locally.) |
| UC-26 | Roles per board: owner, editor, commenter, viewer, patient-viewer | Owner | Enforced on the server, not just hidden in the UI. |
| UC-27 | Audit trail of every open, edit, export and share | Admin, compliance | Append-only; kept at least 1 year; searchable by board, user, date. |

### Release 2: teaching, workflows, governance, 3D

| ID | Feature | Who | What it means in practice |
|---|---|---|---|
| UC-10 | Case templates: case presentation, SOAP, differential diagnosis, problem list | All | Start a board pre-laid out; hospitals can add their own. |
| UC-11 | Ward-round and handover board with task checklist | Ward team | Tick-box tasks per patient/bed that sync live; carried to the next shift. |
| UC-12 | Multi-department case conference (e.g. tumour board), decision recorded | Several departments | Members from several departments; final decision recorded and visible in history. |
| UC-13 | Frames used as slides, ordered into a deck | Faculty | Reorder frames; each frame behaves like a slide. |
| UC-14 | Presenter mode: everyone follows the presenter's view | Faculty, interns | Followers' screens move with the presenter; anyone who pans stops following until they press Follow. |
| UC-15 | Laser pointer and temporary ink that fades | Faculty | Seen by everyone, never saved. |
| UC-16 | Large audience (about 200) in view-only mode | Interns | Viewers watch live; stays smooth for the presenter. |
| UC-17 | Hand over the pen to one intern, then take it back | Faculty | Temporary edit right for one person. |
| UC-18 | Medical shape library: anatomy outlines, ECG grid, organ diagrams | All | Searchable in English, Hindi, Tamil; served from our own server. |
| UC-19 | De-identified copy of a case board for teaching | Faculty | Removes the patient link, comments and image metadata; flags images that may still show identity. |
| UC-28 | Break-glass access to a board outside your team | Doctor, admin | Must give a reason; logged and reviewed by admin. |
| UC-29 | Retention and erasure per board type | Admin | Rules per board kind; scheduled soft delete; restore by admin within retention. |
| UC-30 | Hospital admin manages departments, templates and policies | Hospital admin | Admin screens per hospital. |
| UC-33 | Rotatable 3D anatomy model on a board; rotation and pinned labels sync | Faculty, doctor | Place a heart, knee or spine model as an element on the 2D board; rotate/zoom; pins with labels stay attached to the surface; others see rotation live; export uses the current view. |

### Release 3: patient explanation

| ID | Feature | Who | What it means in practice |
|---|---|---|---|
| UC-20 | Start a patient board from an anatomy or procedure template | Doctor | E.g. "knee replacement", "angioplasty". |
| UC-21 | Draw live in front of the patient on a tablet or shared screen | Doctor, patient | Simple patient view: big controls, no comments or history. |
| UC-22 | Labels in the patient's language (Hindi, Tamil, etc.) | Doctor | Switch EN / HI / TA; text renders correctly on screen and in export. Translations reviewed by native speakers. |
| UC-23 | Send the patient an expiring, view-only link or PDF | Doctor | Link expires in 7 days by default, revocable; sent by SMS/WhatsApp/email through hospital channels (mocked locally). Case boards are never shared by public link. |
| UC-24 | Remote explanation with a family member joining by link | Doctor, family | Family opens the link without login and watches the doctor draw live; cannot edit. |

### Later (after the first year)

| ID | Feature | Note |
|---|---|---|
| UC-31 | Voice/video inside the board | Needs self-hosted media relay (TURN). Only an interface now. |
| UC-32 | AI summary of a case discussion into the patient note | Needs a self-hosted model. Only an interface now. |

## 6. Quality bar

| Measure | Target |
|---|---|
| Board opens (cached app, 500 elements) | under 2 s |
| First open on a new device | under 5 s on 4G |
| Drawing | smooth (60 fps) at 2,000 elements on a 4-year-old Android tablet |
| Edit visible to others | under 300 ms on the same Wi-Fi; under 1 s across cities |
| Concurrent editors / viewers per board | 20 / 200 |
| Offline without loss | 8 hours |
| Board size | under 2 MB of drawing data (images stored separately) |
| Uptime (pilot) | 99.5% in working hours; data loss window under 1 minute; restore within 4 hours |
| Browsers | last 2 versions of Chrome, Edge, Safari (iPad), Firefox |

Promises to users: every device ends up showing the same board; no edit is silently lost;
"All changes saved" means saved on the server; undo only undoes your own actions; viewers
cannot change a board; cursors and live ink are never stored.

Not promised: if two people change the same thing at the same instant, one change wins
(softened by "typing" badges); offline users see others' changes only after reconnecting;
pixel-identical rendering across browsers.

## 7. Privacy and compliance

- Case boards are patient health data under India's DPDP Rules 2025 (core duties from about May 2027).
- All servers, files and backups in India, on servers ZenoHosp controls.
- Encryption in transit (TLS 1.3) and at rest.
- Patient identity stays in HMS; medraw stores references only.
- Every open, edit, export, share, role change and break-glass is audited.
- Exports are watermarked. Patient links expire and can be revoked.
- External security test (VAPT) before any real patient data, then yearly.
- HIPAA only if non-Indian clients come later.

## 8. Out of scope

- Voice/video calls and AI summaries (UC-31, UC-32) until after the first year.
- Full DICOM viewer (CT/MRI series). Images are single frames; a dedicated viewer could come later.
- Replacing the HMS: medraw does not store patient demographics, orders or notes; it
  attaches exports to the HMS record.
- Native mobile apps. medraw is a web app installable on tablets; ZenoHosp Flutter apps can embed it.
- Any paid library or hosted service (tldraw, Liveblocks, Firebase, cloud AI, public CDNs).
- A general design tool. Huge boards (over 10,000 elements) are not a target.
- Real patient data in the local build.

## 9. Open questions (confirm with the user before relying on them)

- ZenoHosp HMS API shape for login (OIDC?), cases and care teams.
- On-premise per hospital, or one India cloud for all hospitals?
- Is an exported board part of the legal medical record?
- Will there be non-Indian clients (HIPAA)?
- Which 3D anatomy models (licence) and which templates each department wants.
