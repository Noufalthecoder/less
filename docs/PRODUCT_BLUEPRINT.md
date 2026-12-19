# LESS. --- Product Blueprint

## Product vision, complete feature specification, user journeys, use cases, architecture, deployment and pricing

**Positioning:** One source. Every audience. Every medium. Continuous
improvement.

**Product definition:** LESS. transforms business documents into
editable, stakeholder-aware, interactive content experiences. It helps
authors create and improve content, helps readers understand it in their
own context and language, and helps teams align around the decisions
that matter.

------------------------------------------------------------------------

# 1. Executive summary

Business content is usually created once and distributed to people with
very different roles, priorities and levels of technical knowledge. A
CEO, product manager and developer may all receive the same proposal,
yet each needs different information to make a decision.

LESS. addresses this problem through four connected capabilities:

1.  **Understand:** Analyse source documents, identify evidence, map
    stakeholder requirements and detect content friction.
2.  **Create:** Generate a polished interactive brochure and let authors
    edit it manually or through natural-language prompts.
3.  **Interact:** Give every reader a personalised experience with
    contextual chat and multilingual voice assistance.
4.  **Improve:** Learn from reader interactions, identify friction and
    help authors improve future versions.

LESS. is not intended to replace the original document or become a
generic chatbot. It creates a structured, evidence-linked experience
from the source material and preserves the relationship between the
source, generated content and reader-facing answers.

## Product pillars

  -----------------------------------------------------------------------
  Pillar                              Purpose
  ----------------------------------- -----------------------------------
  LESS Intelligence                   Understand documents, evidence,
                                      stakeholders and content gaps

  LESS Studio                         Generate and visually edit
                                      interactive brochures

  LESS Experience                     Deliver personalised, interactive,
                                      multilingual reader journeys

  Furrow Intelligence                 Detect content and reading
                                      friction; recommend improvements

  LESS Analytics                      Show engagement, stakeholder
                                      alignment and improvement signals

  LESS Connect                        Connect content sources and, later,
                                      collaboration tools
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 2. Core product principles

-   **One source of truth:** Generated pages, explanations and voice
    responses must remain grounded in approved source material.
-   **Personalised presentation, consistent facts:** Stakeholders can
    see different paths and levels of detail without changing the
    underlying facts.
-   **Evidence over invention:** Claims should link back to source
    passages. Missing information must be identified as missing, not
    guessed.
-   **Human approval:** Authors approve important rewrites and publish
    changes.
-   **Interaction without friction:** Readers can ask questions directly
    from the page they are viewing.
-   **Privacy by design:** Support local/private deployment as well as
    cloud deployment.
-   **Token efficiency:** Reuse extracted content, retrieval results and
    structured representations instead of repeatedly sending entire
    documents to an LLM.

------------------------------------------------------------------------

# 3. End-to-end product workflow

``` text
CONTENT CONNECTORS
Paperflite · Google Drive · Salesforce · PDF/DOCX/PPTX upload
        |
        v
LESS INTELLIGENCE ENGINE
Document understanding · Evidence mapping · Stakeholder requirements
Gap detection · Furrow source-friction analysis
        |
        v
DYNAMIC EXPERIENCE GENERATOR
Role-based MCQs · Personalised content paths · Open-ended discovery
        |
        v
LESS STUDIO
Generated brochure · Manual editing · Prompt-based page editing
        |
        v
PUBLISH
One live link · Stakeholder-specific entry paths · Access controls
        |
        v
READER EXPERIENCE
Interactive pages · Click-to-ask contextual chat · Page-level voice
Multilingual interaction · Helpful/unresolved feedback
        |
        v
COLLECTIVE INTELLIGENCE
Stakeholder alignment · Conflicts · Unmet requirements · Next actions
        |
        v
FURROW + LESS ANALYTICS
Source friction · Reading friction · Help rate · Unresolved questions
        |
        v
AUTHOR IMPROVEMENT
AI rewrite suggestions · Manual edits · Version comparison · Republish
        |
        +----------------------> back to LESS STUDIO
```

The flow is continuous: reader interactions and author changes inform
later versions. The source document remains distinct from the generated
presentation layer.

------------------------------------------------------------------------

# 4. Content connectors and ingestion

## 4.1 Supported inputs

**MVP inputs** - PDF upload - DOCX upload - PPTX upload - Text/Markdown
upload - Direct text or prompt input

**Planned connectors** - Paperflite - Google Drive - Salesforce content
and relevant opportunity context - Other document repositories through
authorised integrations

## 4.2 Ingestion pipeline

1.  Accept the file or connector reference.
2.  Extract text, headings, tables, images and document metadata.
3.  Preserve page numbers, section names and source offsets where
    possible.
4.  Identify entities, dates, monetary values, metrics, claims and
    commitments.
5.  Split the document into semantically meaningful sections and chunks.
6.  Create embeddings and searchable indexes where required.
7.  Build a structured document representation.
8.  Store source provenance so generated content can cite its origin.

**Important:** Do not flatten every document into one large text string.
Keep section boundaries, table structure and source references. This
makes retrieval more accurate and reduces repeated token usage.

------------------------------------------------------------------------

# 5. LESS Intelligence Engine

The intelligence engine prepares the source material before brochure
generation.

## 5.1 Document understanding

-   Identify document type and purpose.
-   Extract the document outline and section hierarchy.
-   Understand paragraphs, tables, charts and footnotes.
-   Extract key claims, facts, numbers, dates and commitments.
-   Identify named entities, products, teams and stakeholders.
-   Detect repeated or redundant content.
-   Build a concise structured representation of the document.

## 5.2 Stakeholder requirement mapping

LESS. identifies the likely information needs of different stakeholders.

  -----------------------------------------------------------------------
  Stakeholder                         Typical information needs
  ----------------------------------- -----------------------------------
  CEO / Executive                     ROI, business impact, investment,
                                      risk, strategic fit

  Product Manager                     Customer value, roadmap fit,
                                      adoption, success metrics

  Developer / Technical Lead          Architecture, APIs, integrations,
                                      security, effort

  Procurement / Legal                 Pricing, contract terms,
                                      compliance, liabilities

  Operations                          Implementation, support,
                                      maintenance, operational impact
  -----------------------------------------------------------------------

Authors can define their own personas and requirements.

## 5.3 Evidence validation

-   Link generated claims to source passages.
-   Identify unsupported claims.
-   Preserve exact numbers and named entities.
-   Distinguish stated facts from inferred recommendations.
-   Mark information as unavailable when the source does not contain it.
-   Maintain source references across brochure versions.

## 5.4 Gap and conflict detection

-   Identify stakeholder requirements not addressed by the source.
-   Detect conflicting statements or values.
-   Flag ambiguous wording and undefined terms.
-   Identify claims that lack evidence.
-   Identify information that may require author clarification.

A gap means **the document does not establish the required
information**. It does not automatically mean the claim is false.

------------------------------------------------------------------------

# 6. Furrow Intelligence --- friction detection and improvement

Furrow is integrated into LESS. rather than operating as a separate
product.

It has two complementary analysis stages.

## 6.1 Source-level friction analysis

Before the brochure is generated, Furrow analyses the source data for:

-   Dense paragraphs and long sentences.
-   Complex tables and pricing structures.
-   Undefined technical terminology.
-   Ambiguous clauses and commitments.
-   Unexplained metrics and acronyms.
-   Missing assumptions or supporting evidence.
-   Conflicting information.
-   Sections likely to require additional context.

Furrow assigns a friction category and severity, explains why the
content may be difficult to understand, and recommends an appropriate
treatment.

Possible treatments: - Simplify the wording. - Add a definition or
explanation. - Convert a table into a comparison visual. - Add a process
diagram. - Add an FAQ. - Highlight an assumption or limitation. - Ask
the author to provide missing information.

## 6.2 Experience-level friction signals

After publication, LESS. can observe anonymous or pseudonymous
interaction signals, subject to the organisation's privacy settings.

Possible signals: - Repeated visits to a section. - Long dwell time,
adjusted for inactivity. - Scroll reversals within a section. - Repeated
opening of an explanation. - Questions asked from a particular page. -
Reader feedback that an explanation was not helpful.

These are **friction signals, not proof of confusion**. A reader may
revisit a section because they are comparing information or reading
carefully.

## 6.3 Reader assistance

When a reader appears to be struggling: - Offer a discreet contextual
prompt. - Open the contextual chat panel on request. - Explain the
selected passage in simpler language. - Cite the relevant source
passage. - Offer follow-up questions. - Record whether the explanation
helped. - Allow the reader to dismiss the prompt.

## 6.4 Author dashboard

-   Section-level friction heatmap.
-   Source-level friction findings.
-   Reader interaction signals.
-   Questions asked by section.
-   Help rate and unresolved count.
-   Commonly requested explanations.
-   Suggested content improvements.
-   Version-to-version friction comparison.

## 6.5 Rewrite and validation

-   Generate a clearer rewrite of a selected passage.
-   Compare old and new text side by side.
-   Check numbers, currencies, dates, names and commitments.
-   Flag any missing or changed critical information.
-   Require author approval before publishing.
-   Preserve the original source and presentation version history.

A number-preserving check alone is not sufficient to guarantee semantic
equivalence. Critical commercial, legal and technical content should
receive explicit validation and human review.

------------------------------------------------------------------------

# 7. Dynamic Experience Generator

LESS. creates an interactive brochure from the structured source
representation.

## 7.1 Role-based entry

The author can configure: - Intended audience and stakeholder roles. -
Key decisions the reader needs to make. - Priority information for each
role. - Preferred depth and technical level. - Desired tone and
language.

## 7.2 Reader discovery

When a reader opens the live link, they can: - Select a role such as
CEO, PM or developer. - Answer a short set of role-based MCQs. - Select
priorities such as ROI, cost, security or implementation. - Use an
open-ended question if their role is not listed. - Skip personalisation
and explore the general brochure.

## 7.3 Personalised content

LESS. can: - Prioritise relevant sections. - Reorder the reader's
journey. - Provide role-appropriate explanations. - Adjust technical
depth and terminology. - Surface relevant evidence and caveats. -
Recommend the next section based on the reader's stated priorities.

Personalisation must not silently alter factual claims, pricing,
commitments or legal terms.

------------------------------------------------------------------------

# 8. LESS Studio --- brochure generation and Canva-like editing

LESS. generates a polished web brochure and provides a visual editor for
authors.

## 8.1 Generation

-   Multi-page interactive brochure.
-   Reusable themes and layouts.
-   Responsive desktop and mobile design.
-   Text, image, table, chart and icon blocks.
-   Visual summaries of complex content.
-   Role-aware page variants.
-   Evidence-linked content blocks.

## 8.2 Manual visual editing

The designer can: - Select and edit any page. - Edit text inline. -
Drag, resize and reposition elements. - Add, remove, duplicate and
reorder blocks. - Change fonts, colours, spacing and backgrounds. -
Insert images, icons, charts, tables and callouts. - Choose from
reusable layouts and templates. - Preview the page at different screen
sizes. - Lock sensitive or approved content blocks.

## 8.3 Prompt-based editing

The designer can select a page or an individual block and enter a
natural-language instruction.

Examples: - "Make this page more visual." - "Simplify the pricing table
without changing the values." - "Explain this technical section for a
non-technical executive." - "Turn these three benefits into comparison
cards." - "Use a more professional visual tone." - "Reduce the text
while preserving all commitments."

The system should show a preview and a change summary before applying
the edit.

## 8.4 Design safeguards

-   Keep factual content separate from layout and styling.
-   Preserve the source mapping for factual claims.
-   Lock pricing, dates, legal terms and commitments when required.
-   Validate critical content after AI edits.
-   Maintain version history and rollback.
-   Require author approval before publishing.

**MVP recommendation:** Build a page/block editor, not a complete Canva
replacement. A reliable editor with text, image, layout and style
controls is more valuable than dozens of unfinished design tools.

------------------------------------------------------------------------

# 9. Published reader experience --- complete user-side flow

This is the experience a buyer or other stakeholder sees after receiving
the brochure link.

## 9.1 Open the link

The reader opens a secure live URL from email, WhatsApp, a QR code or
another channel.

The page can show: - Company and proposal branding. - Brochure title and
a short introduction. - Optional role selection. - Language
preference. - A clear privacy notice where interaction analytics are
enabled.

The reader can continue without creating an account if the author has
enabled anonymous access.

## 9.2 Select a role and priorities

Example:

**"What best describes your role?"** - CEO / Executive - Product
Manager - Developer - Procurement - Other

Then the reader can select what matters most: - ROI - Cost - Security -
Customer value - Technical feasibility - Implementation time

For an unlisted role, the reader can describe their responsibilities in
a short text response.

## 9.3 Explore the personalised brochure

The reader sees a clean, responsive, interactive brochure.

The experience can include: - Role-relevant sections. - Navigation
between pages. - Expandable explanations. - Charts, diagrams,
comparisons and tables. - Relevant evidence and citations. - A
persistent option to ask a question.

The brochure is a shared published experience, but the content path can
adapt to the reader's role and preferences.

## 9.4 Click-to-ask contextual chat

**This is the primary text interaction.**

1.  The reader left-clicks or selects a paragraph, table, chart or
    content block.
2.  A small contextual action appears: **"Ask about this."**
3.  The reader enters a doubt or question.
4.  A chat panel opens on the **left side** of the brochure.
5.  The selected page element is attached as context.
6.  LESS. answers using the relevant source material and provides
    evidence references.
7.  The reader can continue asking follow-up questions in the same chat.
8.  The reader can select another page element and ask a new question
    without losing the conversation context.
9.  The reader can mark the answer helpful or unresolved.

Example:

A buyer selects a pricing row and asks:

"Does this price include implementation?"

LESS. responds using the source. If implementation is not specified, it
says so clearly and can offer to submit the question to the author.

### Chat panel behaviour

-   Opens on the left side of the brochure.
-   Keeps the current brochure page visible.
-   Shows which page or element the question refers to.
-   Supports follow-up questions.
-   Displays source references.
-   Supports text input and language selection.
-   Can retain conversation context during the active session.
-   Can be collapsed without losing the reader's place.

The chat is not a separate general-purpose knowledge-base agent. It is a
**contextual assistant embedded in the brochure experience**, grounded
in the authorised source content.

## 9.5 Page-level voice interaction

Each brochure page has a microphone/voice-assistant control.

Reader journey: 1. Reader opens a page. 2. Reader taps the voice
control. 3. The reader asks a question aloud. 4. Speech is transcribed
and interpreted. 5. The page context and selected source material are
supplied to the assistant. 6. The answer is generated from the
authorised source. 7. The answer is spoken aloud and also appears in the
**same left-side chat panel**. 8. The reader can continue by speaking or
typing.

Voice should not create a disconnected second conversation. Text and
voice use the same conversation thread.

### Stakeholder-specific voice styles

  Stakeholder       Suggested response style
  ----------------- --------------------------------------------------------
  CEO               Concise, professional, outcome-oriented
  Product Manager   Conversational, customer- and roadmap-focused
  Developer         Precise, technical and implementation-focused
  Procurement       Formal, explicit and careful about contractual wording

These are communication styles, not different factual knowledge bases.

### Multilingual interaction

-   Speech input in the reader's preferred language.
-   Text responses in the selected language.
-   Spoken responses in that language.
-   Language switching during a session.
-   Preserve original technical terms where translation could cause
    ambiguity.
-   Provide a transcript for accessibility.

For example, a reader can ask a pricing question in Malayalam and
receive a Malayalam spoken explanation grounded in the English proposal.

### Voice safeguards

-   Clearly indicate when the microphone is active.
-   Ask for microphone permission.
-   Provide a text-only fallback.
-   Avoid storing raw audio unless explicitly required and disclosed.
-   Provide a stop/mute control.
-   Respect organisation and document permissions.

## 9.6 Feedback and unresolved questions

After an explanation, the reader can select: - Helpful - Not helpful -
Still unclear

Unresolved questions can be surfaced to the author or seller. The reader
should be told when a question is being shared.

## 9.7 Reader journey summary

``` text
Receive live link
      |
      v
Open brochure
      |
      v
Choose role / priorities / language
      |
      v
Explore personalised pages
      |
      +-----------------------------+
      |                             |
      v                             v
Select page element             Tap microphone
      |                             |
      v                             v
Ask a question by text          Ask by voice
      |                             |
      +--------------+--------------+
                     |
                     v
       Left-side contextual chat panel
                     |
                     v
        Grounded answer + evidence
                     |
                     v
       Continue by typing or speaking
                     |
                     v
       Helpful / Not helpful / unresolved
                     |
                     v
       Signals flow into author analytics
```

------------------------------------------------------------------------

# 10. Collective Intelligence

LESS. can aggregate stakeholder inputs from the same proposal
experience.

## 10.1 Shared alignment view

-   Shared priorities across stakeholders.
-   Different or conflicting expectations.
-   Unmet requirements.
-   Questions that remain unanswered.
-   Areas where stakeholders need additional evidence.
-   Recommended actions before the decision.

## 10.2 Example

  -----------------------------------------------------------------------
  Stakeholder             Priority                Unresolved concern
  ----------------------- ----------------------- -----------------------
  CEO                     ROI and risk            No quantified payback
                                                  period

  PM                      Adoption and customer   No adoption targets
                          value                   

  Developer               Security and            Security architecture
                          integration             not specified
  -----------------------------------------------------------------------

LESS. can recommend that the author add a payback model, adoption
assumptions and a security architecture section.

It should distinguish source-backed facts from recommendations and
missing information.

------------------------------------------------------------------------

# 11. LESS Analytics

## Author dashboard

-   Brochure views and engagement.
-   Page-level and section-level interaction.
-   Source friction findings.
-   Reading friction signals.
-   Questions asked by page.
-   Most requested explanations.
-   Helpful and unresolved response counts.
-   Stakeholder-specific engagement.
-   Content improvement recommendations.
-   Version history.
-   Before-and-after comparison.

## Seller view

Provide cautious suggestions, for example:

"Buyer revisited the pricing section several times. It may be worth
clarifying implementation costs."

Do not state that a buyer is confused, objecting or likely to reject the
proposal based solely on behaviour.

## Measurement principles

-   Separate source friction from reader behaviour.
-   Label simulated data in demos.
-   Avoid treating dwell time as proof of comprehension.
-   Make analytics configurable and privacy-aware.
-   Use aggregated reporting where possible.

------------------------------------------------------------------------

# 12. Optional add-ons and future extensions

These are valuable extensions, but should not expand the initial MVP.

## 12.1 Presentation component library

Pre-built components can help explain information that cannot be
simplified away.

Examples: - Stakeholder conflict comparison. - Pros/cons and trade-off
cards. - Process flows. - Architecture diagrams. - ROI and cost
breakdowns. - Timelines and implementation roadmaps. - FAQ and
objection-handling blocks. - Risk and mitigation cards. - Feature
comparison tables.

The author can insert these components into the brochure and edit them
in LESS Studio.

## 12.2 MCP and collaboration connectors

Expose authorised brochure information and selected actions through an
MCP server or connector.

Potential integrations: - Slack - Microsoft Teams - Internal AI
assistants - Other MCP-compatible clients

Possible interactions: - Ask questions about the brochure. - Retrieve a
cited passage. - Summarise a section for an internal discussion. -
Retrieve unresolved questions. - Share a link to a specific page. -
Retrieve approved stakeholder summaries.

The connector must enforce the same document permissions as the live
brochure.

A simpler fallback is to share or upload the brochure directly into
Slack or Teams. MCP is an integration path, not a prerequisite for
collaboration.

## 12.3 Additional distribution

-   WhatsApp sharing.
-   QR-code distribution.
-   Email previews.
-   Website embeds.
-   Downloadable PDF or presentation.
-   Additional languages and voice options.

------------------------------------------------------------------------

# 13. Local and cloud deployment

LESS. should be available in both **local/private deployment** and
**cloud-hosted deployment**. Organisations can choose based on privacy,
infrastructure, cost and scale.

## 13.1 Local deployment

The application runs on a customer's machine, workstation or private
server.

Suggested components:

  -----------------------------------------------------------------------
  Layer                               Options
  ----------------------------------- -----------------------------------
  Frontend                            Next.js

  Backend                             FastAPI

  LLM inference                       Ollama

  Embeddings                          BGE / E5 via Hugging Face

  Vector search                       FAISS or local Qdrant

  Relational database                 SQLite for prototype; PostgreSQL
                                      for multi-user

  Speech recognition                  faster-whisper

  Text-to-speech                      Piper

  File storage                        Local filesystem or private object
                                      storage
  -----------------------------------------------------------------------

### Advantages

-   Greater control over sensitive documents.
-   Can avoid sending document content to external LLM APIs.
-   Local inference costs are tied to provisioned hardware rather than
    per-token API charges.
-   Suitable for private or restricted environments.

### Trade-offs

-   Requires sufficient RAM, CPU and ideally GPU resources.
-   Local voice models can add latency.
-   The customer is responsible for updates, backups and availability.
-   Multi-user access requires a properly configured private server, not
    just a developer laptop.

## 13.2 Cloud deployment

Suggested components:

  Layer            Options
  ---------------- ------------------------------------------------
  Frontend         Vercel or cloud-hosted Next.js
  Backend          Cloud Run, AWS or Azure
  Database         Managed PostgreSQL / Supabase
  File storage     S3 or Cloudflare R2
  Vector search    pgvector or Qdrant
  CDN and edge     Cloudflare
  Authentication   Firebase Auth or Supabase Auth
  Monitoring       Cloud provider monitoring and application logs

### Advantages

-   Live brochures accessible from anywhere.
-   Easier multi-user access and collaboration.
-   Centralised analytics and version management.
-   Scalable compute and storage.

### Trade-offs

-   Ongoing hosting and inference costs.
-   Sensitive content needs appropriate encryption, access controls and
    retention policies.
-   Third-party speech or AI APIs may transmit content outside the
    customer's environment.

## 13.3 Hybrid deployment

Recommended long-term option:

-   Cloud-hosted frontend and live brochure delivery.
-   Cloud database and object storage.
-   Private inference server for document analysis, embeddings, RAG and
    generation.
-   Self-hosted speech services where privacy requires them.
-   Authenticated APIs between cloud services and the private inference
    environment.

The customer can select cloud AI, private AI or local AI according to
their plan and security requirements.

**Privacy note:** "Local LLM" alone does not make the entire product
local. File storage, logs, analytics, speech services and telemetry must
also be configured to avoid unwanted external data transfer.

------------------------------------------------------------------------

# 14. Token consumption and inference-cost optimisation

Token efficiency is a core product requirement, not a late optimisation.
LESS. repeatedly works with the same source documents, so it should
avoid sending the entire document to an LLM for every task or reader
question.

## 14.1 Core strategy

**Extract once. Structure once. Retrieve selectively. Reuse wherever
possible.**

### A. One-time document processing

-   Extract document text and tables once.
-   Generate structured sections and metadata once.
-   Create embeddings once per source version.
-   Cache document summaries and stakeholder maps.
-   Reuse source extraction across brochure generation, chat, voice and
    Furrow.

Avoid re-parsing and re-embedding an unchanged document for every
reader.

### B. Hierarchical retrieval

Instead of passing an entire document into every prompt:

1.  Identify the current page or selected element.
2.  Retrieve its linked source chunks.
3.  Search related sections only when needed.
4.  Rerank the small candidate set.
5.  Send only the most relevant evidence to the model.

This reduces prompt size and can improve answer focus.

### C. Context-aware chat

The reader's selected paragraph, table or page is already known.

Use: - Selected element text. - Current page summary. - Relevant source
chunks. - A short conversation summary. - Recent conversation turns.

Do not resend the entire brochure or complete conversation history on
every turn.

### D. Shared text and voice conversation

Voice and text should use the same session and conversation state.

-   Transcribe audio to text.
-   Reuse the same retrieval and answer pipeline.
-   Return text and speech.
-   Do not run separate LLM conversations for voice and text.
-   Generate speech only for the answer, not for the entire source
    document.

### E. Furrow's efficient analysis

-   Run source-level analysis once per document version.
-   Prioritise suspicious sections rather than repeatedly analysing
    every paragraph.
-   Use deterministic checks for numbers, dates, currency and basic
    structural validation.
-   Use LLMs only for semantic ambiguity and rewrite tasks.
-   Analyse behavioural aggregates periodically instead of sending every
    raw browser event to an LLM.

### F. Prompt and output discipline

-   Use short task-specific system prompts.
-   Use structured JSON outputs where practical.
-   Limit explanation length.
-   Avoid asking for reasoning traces.
-   Set output token limits.
-   Use smaller models for classification and extraction.
-   Reserve larger models for complex synthesis and difficult questions.

### G. Caching

Cache: - Document summaries. - Section summaries. - Stakeholder maps. -
Embeddings. - Frequently asked questions. - Repeated retrieval
results. - Stable answers for identical questions where permissions and
context match.

Cache keys must include document version, user permissions and relevant
context. Never reuse an answer across documents or users when access
rights differ.

### H. Model routing

  Task                   Preferred approach
  ---------------------- -------------------------------
  File extraction        Deterministic parsing tools
  Number/date checks     Code, not an LLM
  Basic classification   Small local model
  Embeddings             Local embedding model
  Retrieval              Vector + keyword search
  Simple explanation     Small/efficient model
  Complex synthesis      Larger model only when needed
  Voice transcription    Speech recognition model
  Voice output           TTS model

### I. Avoid unnecessary agent calls

Do not make every feature a separate autonomous agent.

Use a shared orchestration layer with specialised functions: - Document
analysis. - Stakeholder mapping. - Friction analysis. - Brochure
generation. - Contextual question answering. - Rewrite and validation.

Only invoke the functions required for the current task.

## 14.2 Token-efficient request flow

``` text
Reader selects a pricing table
        |
        v
Use existing page and element context
        |
        v
Retrieve linked source passages
        |
        v
Add compact conversation summary
        |
        v
Send limited evidence to the model
        |
        v
Generate concise grounded answer
        |
        v
Return text and optional TTS audio
```

## 14.3 Measure efficiency

Track: - Input and output tokens per document. - Tokens per reader
question. - Average retrieval context size. - Cache hit rate. - Cost per
published brochure. - Cost per active reader. - Speech minutes per
reader. - Percentage of requests handled without a large model.

The product should aim to reduce cost per useful answer, not merely
minimise token count at the expense of answer quality.

------------------------------------------------------------------------

# 15. Technical architecture

## Suggested stack

  Area              Suggested technology
  ----------------- -------------------------------------------------
  Frontend          Next.js, TypeScript, Tailwind, shadcn/ui
  Brochure editor   Custom page/block editor; drag-and-drop library
  Backend           Python FastAPI, Pydantic
  Database          PostgreSQL
  Vector search     pgvector or Qdrant
  File extraction   PyMuPDF, python-docx, python-pptx
  Embeddings        BGE / E5
  Local LLM         Ollama
  Cloud LLM         Pluggable provider adapter
  Speech-to-text    faster-whisper or managed STT
  Text-to-speech    Piper or managed TTS
  Analytics         Event pipeline + PostgreSQL
  Charts            Recharts
  Deployment        Docker; cloud or private server

## Main backend modules

-   `ingestion`: file upload, extraction and normalisation.
-   `document_intelligence`: document structure, entities and claims.
-   `evidence`: source references and provenance.
-   `stakeholders`: persona and requirement mapping.
-   `furrow`: friction analysis and improvement suggestions.
-   `generation`: brochure and page generation.
-   `studio`: page/block edits and versioning.
-   `reader`: live brochure delivery and session management.
-   `conversation`: contextual chat.
-   `voice`: speech input/output orchestration.
-   `analytics`: reader events and author dashboards.
-   `connectors`: external content and collaboration integrations.

## Illustrative API surface

  -----------------------------------------------------------------------------
  Endpoint                                  Purpose
  ----------------------------------------- -----------------------------------
  `POST /documents`                         Upload a source document

  `GET /documents/{id}`                     Retrieve document status and
                                            metadata

  `POST /documents/{id}/analyse`            Run intelligence and Furrow
                                            analysis

  `GET /documents/{id}/friction`            Retrieve source friction findings

  `POST /documents/{id}/generate`           Generate a brochure

  `GET /brochures/{id}`                     Retrieve brochure structure

  `PATCH /brochures/{id}/pages/{page_id}`   Edit page/block content

  `POST /brochures/{id}/publish`            Publish a version

  `GET /share/{token}`                      Deliver the public/authorised
                                            reader experience

  `POST /chat`                              Ask a contextual question

  `POST /voice/transcribe`                  Transcribe reader speech

  `POST /voice/speak`                       Generate spoken output

  `POST /reader/events`                     Record permitted interaction events

  `POST /reader/feedback`                   Record helpful/unresolved feedback

  `GET /analytics/{brochure_id}`            Retrieve author analytics

  `POST /rewrites`                          Generate a rewrite proposal

  `POST /rewrites/{id}/validate`            Validate critical content

  `POST /rewrites/{id}/publish`             Approve and publish a revision
  -----------------------------------------------------------------------------

These are a proposed interface, not a commitment to implement every
endpoint in the MVP.

------------------------------------------------------------------------

# 16. Data model overview

Core entities:

-   `organisations`
-   `users`
-   `documents`
-   `document_versions`
-   `document_sections`
-   `source_chunks`
-   `source_evidence`
-   `stakeholder_profiles`
-   `stakeholder_requirements`
-   `friction_findings`
-   `brochures`
-   `brochure_versions`
-   `brochure_pages`
-   `brochure_blocks`
-   `reader_sessions`
-   `reader_events`
-   `conversations`
-   `messages`
-   `feedback`
-   `rewrite_proposals`
-   `publish_events`

Important relationships: - A brochure version is generated from a
specific document version. - A page/block can reference one or more
source chunks. - A reader session belongs to a brochure version. - A
chat message can reference a page, selected element and source
evidence. - A rewrite proposal is linked to the old and proposed page
versions. - Analytics should distinguish source friction from observed
reader friction.

------------------------------------------------------------------------

# 17. Sample use cases

## Use case 1: Enterprise sales proposal

**Scenario:** A company shares a 25-page proposal for an AI
customer-support automation platform.

### Author journey

1.  Upload the proposal from PDF or Google Drive.
2.  LESS. extracts the content and maps evidence.
3.  Furrow identifies dense pricing terms, missing implementation
    assumptions and unexplained technical terminology.
4.  The author generates an interactive brochure.
5.  The designer manually edits the pricing page and uses a prompt to
    simplify the implementation section.
6.  The author publishes one live link.

### Reader journey

-   CEO chooses ROI and risk priorities.
-   PM chooses customer value and adoption.
-   Developer chooses architecture and integrations.
-   Each sees a role-aware journey.
-   The developer selects an API integration block and asks a question
    in the left-side chat.
-   The CEO asks a pricing question by voice and receives a professional
    spoken answer.
-   A PM asks in their preferred language and receives a translated
    explanation.

### Improvement

LESS. aggregates unresolved questions and stakeholder requirements.
Furrow identifies repeated friction around pricing. The author revises
the page and publishes v2.

**Value:** More useful proposal experiences, clearer buyer questions and
better-informed follow-up.

## Use case 2: Employee onboarding handbook

**Scenario:** A company has a long employee handbook and onboarding
pack.

### Author journey

-   Upload the handbook.
-   LESS. identifies policies, procedures, benefits, responsibilities
    and important dates.
-   Furrow flags dense policy language and unclear process descriptions.
-   Generate role-aware onboarding experiences.

### Reader journey

-   New employee sees essential onboarding steps.
-   Manager sees responsibilities and approval workflows.
-   HR sees policy and compliance information.
-   Employee asks a question about leave policy by voice.
-   The contextual assistant explains the relevant policy and cites the
    source.

### Improvement

Analytics identify policies that generate repeated questions. HR
improves the relevant sections and republishes.

**Value:** Less time searching through long handbooks and more
consistent access to policy information.

## Use case 3: Technical product documentation

**Scenario:** A SaaS company publishes a 60-page integration and API
guide.

### Author journey

-   Upload technical documentation.
-   LESS. extracts endpoints, authentication requirements, examples and
    configuration details.
-   Furrow identifies unexplained acronyms, complex setup sequences and
    missing prerequisites.
-   Generate an interactive developer guide with code blocks, diagrams
    and process flows.

### Reader journey

-   Developer selects their integration goal.
-   The brochure prioritises relevant setup sections.
-   Developer selects an authentication block and asks a technical
    question.
-   The assistant answers using the documented instructions and cites
    the source.
-   Voice is available for hands-free explanation, with text transcript
    retained.

### Improvement

Repeated unresolved questions reveal missing examples or unclear setup
steps. The documentation team improves the relevant pages.

**Value:** Faster discovery of technical information and fewer avoidable
documentation gaps.

------------------------------------------------------------------------

# 18. Sample pricing model

The following is an **illustrative starting model in INR**, not a
market-validated price list. Actual pricing should be tested with design
partners and adjusted for inference, storage, speech and support costs.

  Plan                     Indicative price Target customer
  ---------------------- ------------------ ----------------------------------
  Free / Sandbox                         ₹0 Individual experimentation
  Creator                      ₹1,499/month Freelancers and small teams
  Team                         ₹5,999/month Sales and marketing teams
  Business                    ₹19,999/month Growing organisations
  Enterprise / Private               Custom Large or regulated organisations

## Example plan packaging

### Free / Sandbox

-   Limited documents and brochure views.
-   Basic brochure generation.
-   Basic manual editing.
-   Limited contextual chat.
-   LESS branding.
-   No advanced integrations.

### Creator --- ₹1,499/month

-   More documents and published brochures.
-   Standard templates and visual editing.
-   Prompt-based page editing.
-   Basic source friction analysis.
-   Limited AI chat allowance.
-   Basic analytics.
-   Cloud hosting.

### Team --- ₹5,999/month

-   Shared workspace and team collaboration.
-   Stakeholder-aware brochure generation.
-   Furrow source and reader friction analytics.
-   Contextual chat and multilingual voice allowance.
-   Versioning and approval workflow.
-   Custom branding.
-   Standard connectors.

### Business --- ₹19,999/month

-   Advanced permissions and team roles.
-   Higher usage limits.
-   Advanced analytics and stakeholder alignment.
-   Expanded voice and language allowance.
-   More integrations.
-   Priority support.
-   Custom retention settings.

### Enterprise / Private --- Custom pricing

-   Private cloud, customer-managed infrastructure or local deployment.
-   SSO and advanced access control.
-   Custom retention and audit requirements.
-   Private inference options.
-   MCP and collaboration integrations.
-   Dedicated support and service commitments.

## Usage-based components

To protect margins, separate subscription features from expensive
consumption.

Potential metered allowances: - AI generation credits. - Contextual chat
questions. - Voice transcription minutes. - Text-to-speech minutes. -
Document processing volume. - Storage and published brochure views.

Offer transparent usage limits and alerts. Avoid unlimited voice or LLM
usage until actual unit economics are understood.

## Pricing principle

Charge primarily for the business value and team capability, with fair
usage allowances for expensive AI and voice workloads. Local/private
deployment may require a setup fee or annual infrastructure/support
contract.

------------------------------------------------------------------------

# 19. Security, privacy and governance

-   Document-level access control.
-   Organisation and workspace isolation.
-   Encryption in transit and at rest.
-   Signed or access-controlled brochure links.
-   Configurable link expiry.
-   Source and brochure version history.
-   Explicit microphone permissions.
-   Clear disclosure of interaction analytics.
-   Anonymous or pseudonymous reader tracking where possible.
-   Configurable event retention.
-   No raw audio retention by default unless explicitly enabled.
-   Audit logs for edits and publication.
-   Permission checks for MCP and collaboration connectors.
-   No cross-customer cache reuse.
-   Clear distinction between source facts, model-generated explanations
    and recommendations.

------------------------------------------------------------------------

# 20. MVP versus roadmap

The full vision is broad. The MVP should prove the core loop rather than
implement every integration and deployment option.

## MVP --- prove the product

1.  PDF/DOCX upload.
2.  Document extraction and structured representation.
3.  Source-level Furrow friction detection.
4.  Stakeholder requirement mapping.
5.  Interactive brochure generation.
6.  Basic Canva-like page/block editor.
7.  Prompt-based editing for selected blocks.
8.  Shareable live link.
9.  Role-based reader entry.
10. Click-to-ask left-side contextual chat.
11. Grounded answers with source references.
12. One working voice interaction path.
13. Basic multilingual support if time allows.
14. Reader feedback and simple friction analytics.
15. Author approval and republishing.

## Phase 2

-   Better multilingual voice and stakeholder-specific voice styles.
-   Richer manual editor and reusable design components.
-   Advanced source/reader friction comparison.
-   Collective intelligence dashboard.
-   More content connectors.
-   Team workspaces and permissions.
-   Better analytics and version comparison.

## Phase 3

-   MCP server and Slack/Teams integration.
-   Presentation component library.
-   Private and hybrid deployment packaging.
-   Enterprise SSO and governance.
-   Advanced distribution channels.
-   More languages and voice options.
-   Advanced model routing and usage optimisation.

------------------------------------------------------------------------

# 21. Success metrics

Measure whether LESS. improves the content experience, not just whether
people click around.

  Area          Example metric
  ------------- --------------------------------------------------------
  Creation      Time from upload to published brochure
  Editing       Time to resolve a flagged content issue
  Engagement    Completion of relevant content journeys
  Interaction   Percentage of questions receiving grounded answers
  Resolution    Helpful response rate and unresolved question rate
  Friction      Change in friction signals across comparable versions
  Alignment     Number of stakeholder requirements addressed
  Efficiency    Tokens and inference cost per published brochure
  Voice         Successful voice sessions and latency
  Business      Author adoption, repeat publishing and paid conversion

Before-and-after comparisons should use clearly labelled samples and
comparable reader groups. A simple reduction in dwell time does not
prove improved comprehension.

------------------------------------------------------------------------

# 22. Final positioning

## Short pitch

**LESS. turns static business documents into intelligent, editable and
interactive content experiences.**

It understands the source, adapts the experience to each stakeholder,
lets authors design and refine every page, and gives readers contextual
chat and multilingual voice assistance. Furrow identifies where content
creates friction and helps authors improve it using real interaction
signals.

## What makes LESS. different

-   Not just a PDF summariser: it creates an interactive experience.
-   Not just a chatbot: questions are grounded in the exact page and
    source evidence.
-   Not just a brochure generator: authors retain visual and factual
    control.
-   Not just engagement analytics: it identifies potential content
    friction and improvement opportunities.
-   Not just personalisation: it brings stakeholder priorities and
    conflicts together.
-   Not tied to one hosting model: it supports cloud and local/private
    deployment.
-   Designed for efficient inference: document intelligence is reused
    instead of repeatedly processing the entire source.

**LESS. --- Less content to navigate. More clarity to decide.**
