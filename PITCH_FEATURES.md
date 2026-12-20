# LESS: core features for the pitch

**One line:** LESS turns one long sales document into a separate brochure for each stakeholder. The brochure answers questions with citations to the source, and every reader question becomes a signal for the seller's next version.

**The problem:** a 40-page proposal goes to a buying committee. The CEO wants payback, the CTO wants security and the PM wants rollout. Nobody reads the whole document, questions go unanswered, and the seller never learns where the deal got stuck.

**What LESS does:**
1. **Personalises** the brochure for each role.
2. **Answers** reader questions from the source only.
3. **Shows** the numbers visually.
4. **Learns** from what readers ask.
5. **Ships** the next version.

---

## 1. The reader: a brochure you can talk to

Buyers open one link (`/b/<token>`). The brochure reader sits on the right and the AI chat is docked on the left, open by default.

### Chat with citations
- Readers can click any paragraph, table or figure, or highlight a phrase, and choose **Ask about this**.
- Answers come **only from the source document**, and each one cites the page and section it used. Readers can click a citation to jump to it.
- When the source has no answer, the reader can **send the question to the seller**. It shows up in the seller's analytics as an open question.
- **Voice agent:** readers can speak a question and hear the answer back. The voice style follows the stakeholder:

  | Stakeholder | Voice style |
  |---|---|
  | CEO | Professional |
  | PM | Conversational |
  | Developer | Technical |

  Hindi, Tamil and Malayalam are supported.

### Five one-tap page tools (chips above the chat input)

| Chip | What the reader gets | Why it matters |
|---|---|---|
| **Summarise** | The current page in 3 one-line bullets | A busy executive gets the gist in seconds |
| **Compare** | Upload a competitor quote or another proposal (PDF, TXT, MD, CSV, JSON or HTML). See matching figures, figures that differ (e.g. 35% → 30%), what's only on the page, what's only in the file, and which topics the file doesn't cover | Buyers can check one vendor against another inside the brochure |
| **Visualise** | Key figures, percentage bars and how the page is built, as a card in the chat | Numbers turn into a picture straight away |
| **Audio overview** | The page read aloud, with a waveform, play/pause, 1× / 1.25× / 1.5× speed and restart | Readers can listen to the proposal on the go |
| **Video overview** | A walkthrough video embedded in the chat (YouTube, Vimeo, Google Drive or MP4) | The seller's pitch travels with the document |

Compare runs **entirely in the browser**: the buyer's file is never uploaded or stored.

### Canvas: a full view that opens like a Claude artifact
**Open full view** on a Visualise card opens a canvas that takes **about 3/4 of the screen**, with the chat staying beside it. The canvas shows:
- all key figures
- charts drawn from the page (shares, timelines in days, amounts, numeric tables)
- the page structure
- key terms

Esc or ✕ closes it. On phones it opens full screen.

### Visuals built into every brochure
Brochures are more than text. Six ready-made visual blocks pick up the brochure's brand colour and animate as the reader scrolls:

| Visual | Example in the demo |
|---|---|
| **Funnel** | 38,000 tickets → 22,800 tier-1 → 7,980 resolved automatically |
| **Before → after** | CSAT 4.2 → 3.8 (the problem); reference CSAT 3.9 → 4.4 (the result) |
| **Donut** | Year-1 cost split: ₹14.34 lakh across seats, licence and implementation |
| **Timeline** | 10-week rollout: Discovery, Build, Pilot, Rollout |
| **Progress** | 92% answer accuracy needed before go-live |
| **Steps** | Patient journey, OT case pipeline, surgery to invoice, GST returns |

They are ordinary blocks, so sellers can add or change them in the Studio editor. They also export with the brochure, and the AI can generate them through the API.

---

## 2. One link for the whole buying committee

A single shared link, e.g. `/b/zenohosp`, asks **"Who are you reading as?"** The choices are CEO, Product Manager, Developer and **Other**.
- Each role gets its own brochure, ordered for what that role cares about.
- **Other** opens a **General brochure**: what the product is, the module map, the patient journey, financial visibility and next steps.
- The seller sends one link instead of four.

---

## 3. The seller's side: from source to new version

### Furrow AI: find the friction before the buyer does
Furrow AI reads the source and flags:
- weak claims
- conflicting numbers (e.g. "8 weeks" in the summary vs a 10-week plan)
- missing information that each stakeholder will need

### Generate brochures for each stakeholder
One click starts a team of agents that writes one brochure per role. Every factual block is tied to the source text it came from.

### Create new version
1. **Create new version** on a client card starts by fetching new data, with a loader: *"Fetching new data… Checking for data changed since v2…"*
2. The document overview comes back with **New** markers on every section that changed.
3. **Generate new version** writes the next version as a draft. The published version stays live until the seller releases the new one.

### Explore journey
Opens any existing version. When there's more than one, a simple dropdown lists v1, v2 and so on.

### Brochures page
- Each client card shows the cover, the source, a **View** button, stakeholder chips and the last update.
- The version actions (create a new version, explore a version) sit on the card.
- Each brochure can be **downloaded**.

### Analytics that close the loop
Engagement by page, a friction strip showing where readers slowed down or came back, and how the stakeholders' concerns line up with each other. Reader questions turn into the change list for the next version.

---

## 4. First impression

- **Landing page:** sumslab-style motion. 3D blocks travel along a conveyor and form a separate brochure for the CEO, the Product Manager and the Engineer, with brackets marking each one as ready.
- **Pricing:** Free, Starter ₹1,499, Growth ₹4,999, Business ₹12,999 and Enterprise. Recipients always read for free.
- The AI is branded **Furrow AI** throughout.

---

## 5. Demo script (about 4 minutes)

1. **Landing:** show the blocks forming a brochure for each stakeholder.
2. **Furrow AI:** on the Northwind proposal, point out the 8 vs 10 weeks conflict it flags.
3. **Reader** (`/b/northwind?role=ceo`):
   - Show the funnel and before/after visuals.
   - **Summarise**, then **Visualise** → **Open full view** to show the canvas.
   - **Compare** with a competitor file.
   - **Audio overview**.
4. **Common link** (`/b/zenohosp`): pick **Other** to open the General brochure.
5. **Seller:** Brochures → **Create new version** → New markers → **Generate v3** → **Explore journey** dropdown.
6. **Close:** "Every question a buyer asks makes the next version better."

---

## Notes for whoever runs the demo

- **Audio overview** uses the browser's built-in speech, so it needs no backend. Spoken chat answers from the voice agent use the ML service.
- **Video overview** shows an empty state until a link is added to `DEMO_VIDEO` in `apps/web/src/lib/sim/media.ts`.
- **Summarise and chat answers** need the chat backend (qwen2.5), or the canned demo answers.
- **Compare** reads PDF and text files. Word files aren't supported yet.
- **General brochure:** it shows "Not published yet" until it has been generated and released in the simulation.
