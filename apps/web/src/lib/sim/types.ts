/**
 * LESS. product simulation — typed domain model (mirrors PRODUCT_BLUEPRINT.md §16).
 *
 * The brochure content itself reuses the real API contract in `@/lib/types`
 * (Block / Page / Brochure / Citation) so the simulation can be rendered with the
 * existing BrochureRenderer and the reader experience without adapters.
 *
 * Conventions
 * - ids are stable strings; every cross-reference is by id (never by array index).
 * - dates are ISO-8601 strings (see `DATES` in ./constants).
 * - money is a number in INR rupees (see `MONEY` in ./constants); format with `inr()`.
 * - anything marked `demo: true` is simulated and MUST be shown with <DemoDataBadge/>.
 */
import type { Block, BrochureTheme, Citation, Page } from "@/lib/types";

export type { Block, Page, Citation };

/** Id of a SourceChunk ("chk_07_02" = page 7, chunk 2). */
export type ChunkId = string;
export type ISODate = string;

// ------------------------------------------------------------------ workspace

export interface Workspace {
  id: string;
  name: string; // "ZenoHosp"
  plan: string;
  members: WorkspaceMember[];
  privacy: PrivacySettings;
}

export interface WorkspaceMember {
  id: string;
  name: string;
  title: string;
  initials: string;
}

export interface PrivacySettings {
  inference: "local" | "cloud" | "hybrid";
  models: { task: string; model: string; runtime: string }[];
  eventRetentionDays: number;
  rawAudioRetention: boolean;
  readerTracking: "anonymous" | "pseudonymous";
}

// ------------------------------------------------------------------ stakeholders

/** The six Meridian stakeholder roles used throughout the simulation. */
export type StakeholderRoleId = "ceo" | "cfo" | "cto" | "pm" | "procurement" | "ops";

export interface StakeholderProfile {
  role: StakeholderRoleId;
  /** Human label, also used as the reader-facing role string and in Page.role_tags. */
  label: string;
  /** Fictional reader at Meridian Multispeciality Hospital. */
  person: { name: string; title: string };
  priorities: string[];
  /** Requirement ids (see Requirement). */
  requirements: string[];
  /** Suggested answer style (blueprint §9.5). */
  responseStyle: string;
}

export type RequirementStatus = "addressed" | "partial" | "gap";

export interface Requirement {
  id: string;
  role: StakeholderRoleId;
  text: string;
  /** Status as analysed from the original source (document v1). */
  status: RequirementStatus;
  /** Chunks that establish (or partially establish) the requirement. Empty for gaps. */
  evidence: ChunkId[];
  /** One-line rationale shown in Document Intelligence. */
  rationale: string;
  /** Present when a later brochure version changed the status (e.g. v2 payback model). */
  afterRevision?: { version: number; status: RequirementStatus; evidence: ChunkId[]; note: string };
}

/** A requirement the source does not establish (blueprint §5.4: a gap is not a falsehood). */
export interface Gap {
  id: string;
  requirementId: string;
  title: string;
  description: string;
  recommendation: string;
  severity: Severity;
  closedInVersion?: number;
}

export type ConflictKind = "source" | "stakeholder";

/** Either two source statements that disagree, or two stakeholders who want different things. */
export interface Conflict {
  id: string;
  kind: ConflictKind;
  title: string;
  description: string;
  chunkIds: ChunkId[];
  roles: StakeholderRoleId[];
  resolution?: string;
  closedInVersion?: number;
}

// ------------------------------------------------------------------ source document

export type DocumentStatus = "uploaded" | "processing" | "analysed" | "failed";
export type DocumentOrigin = "upload" | "paperflite" | "google_drive" | "salesforce";

export interface SourceSection {
  id: string;
  number: string; // "7"
  title: string; // "Commercials"
  page: number;
  chunkIds: ChunkId[];
}

export interface SourcePage {
  number: number;
  title: string;
  sectionId: string;
}

export interface SourceChunk {
  id: ChunkId;
  page: number;
  /** Section label as shown in citations, e.g. "7.1 Licence and seats". */
  section: string;
  sectionId: string;
  text: string;
  kind: "paragraph" | "table" | "list" | "heading";
  /** "author_addendum" = clarification the author supplied after reader feedback (used by v2). */
  origin: "source" | "author_addendum";
  /** Entities / numbers extracted from the chunk (Document Intelligence). */
  entities?: string[];
}

export interface SourceDocument {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  origin: DocumentOrigin;
  status: DocumentStatus;
  uploadedAt: ISODate;
  analysedAt?: ISODate;
  uploadedBy: string;
  /** Document type/purpose detected by intelligence (§5.1). */
  detectedType: string;
  summary: string;
  pages: SourcePage[];
  sections: SourceSection[];
  chunkIds: ChunkId[];
  /** Key facts extracted (§5.1) — label/value, linked to evidence. */
  keyFacts: { label: string; value: string; chunkId: ChunkId }[];
}

/** Lightweight metadata for documents added during the live demo (upload / connector import). */
export interface UploadedDocumentMeta {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  origin: DocumentOrigin;
  status: DocumentStatus;
  uploadedAt: ISODate;
}

/** A link from a generated claim (block) to the source passages it relies on (§5.3). */
export interface EvidenceLink {
  blockId: string;
  pageId: string;
  chunkIds: ChunkId[];
  /** "stated" = in source; "inferred" = generated recommendation; "missing" = source silent. */
  basis: "stated" | "inferred" | "missing";
}

// ------------------------------------------------------------------ Furrow AI

export type FrictionCategory =
  | "dense"
  | "undefined_term"
  | "ambiguous"
  | "missing_evidence"
  | "complex_table"
  | "conflict";

export type Severity = 1 | 2 | 3;

export type FindingStatus = "open" | "resolved" | "dismissed";

/** Source-level friction (§6.1). */
export interface FrictionFinding {
  id: string;
  chunkId: ChunkId;
  category: FrictionCategory;
  severity: Severity;
  title: string;
  /** The exact span that triggered the finding (substring of the chunk text). */
  excerpt: string;
  explanation: string;
  treatment: string;
  suggestedRewrite?: string;
  /** Roles most likely affected. */
  roles: StakeholderRoleId[];
  /** Brochure version in which it was addressed, if any. */
  resolvedInVersion?: number;
}

/** Experience-level friction signal (§6.2) — signals, never proof of confusion. */
export interface FrictionSignal {
  kind: "revisit" | "long_dwell" | "scroll_reversal" | "explanation_reopened" | "question" | "not_helpful";
  count: number;
}

// ------------------------------------------------------------------ brochure

export type BrochureVersionStatus = "draft" | "published" | "superseded";

export interface BrochureVersion {
  brochureId: string;
  version: number;
  label: string;
  status: BrochureVersionStatus;
  createdAt: ISODate;
  publishedAt?: ISODate;
  author: string;
  /** The document (and addendum) the version was generated from. */
  documentId: string;
  changeSummary: string[];
  pages: Page[];
}

/** The brochure entity. Renderable form is produced by `toReaderBrochure()` in ./seed. */
export interface SimBrochure {
  id: string;
  documentId: string;
  title: string;
  theme: BrochureTheme;
  createdAt: ISODate;
  /** Version currently served at the share link. */
  liveVersion: number;
}

// ------------------------------------------------------------------ reader

export type ReaderFeedback = "helpful" | "not_helpful" | "unclear" | null;

export interface ReaderSession {
  id: string;
  brochureId: string;
  version: number;
  role: StakeholderRoleId;
  readerName: string; // pseudonymous display, e.g. "CFO · Meridian"
  priorities: string[];
  language: string;
  startedAt: ISODate;
  durationSec: number;
  /** Page ids in the order visited (revisits repeat the id). */
  pagePath: string[];
  device: "desktop" | "mobile";
}

export interface ReaderQuestion {
  id: string;
  sessionId: string;
  brochureId: string;
  version: number;
  /** Brochure page id the question was asked from. */
  pageId: string;
  blockId: string | null;
  role: StakeholderRoleId | null;
  channel: "text" | "voice";
  language: string;
  text: string;
  answer: string;
  /** Source chunk ids cited by the answer. Resolve with `citationFor(id)`. */
  citations: ChunkId[];
  feedback: ReaderFeedback;
  /** True when the source could not answer, or the reader marked it still unclear. */
  unresolved: boolean;
  askedAt: ISODate;
  /** "seed" for the pre-recorded dataset, "live" for questions captured during the demo. */
  origin: "seed" | "live";
}

// ------------------------------------------------------------------ analytics

export interface PageAnalytics {
  pageId: string;
  pageTitle: string;
  views: number;
  avgDwellSec: number;
  questions: number;
  unresolved: number;
  helpful: number;
  notHelpful: number;
  signals: FrictionSignal[];
  /** 0–100 composite of the signals above (for the heatmap). */
  frictionScore: number;
}

export interface RoleEngagement {
  role: StakeholderRoleId;
  sessions: number;
  pagesViewed: number;
  avgDwellSec: number;
  questions: number;
  unresolved: number;
  topPageIds: string[];
}

export interface AnalyticsSnapshot {
  brochureId: string;
  version: number;
  periodLabel: string;
  from: ISODate;
  to: ISODate;
  /** Always true in the simulation — render <DemoDataBadge/>. */
  demo: true;
  totals: {
    views: number;
    sessions: number;
    uniqueReaders: number;
    questions: number;
    helpful: number;
    notHelpful: number;
    unclear: number;
    /** helpful / rated answers, 0–1. */
    helpRate: number;
    unresolved: number;
    avgDwellSec: number;
    frictionSignals: number;
  };
  pages: PageAnalytics[];
  roles: RoleEngagement[];
}

// ------------------------------------------------------------------ collective intelligence

export interface CollectiveInsight {
  brochureId: string;
  version: number;
  demo: true;
  sharedPriorities: { theme: string; roles: StakeholderRoleId[]; evidence: ChunkId[] }[];
  conflicts: string[]; // Conflict ids
  unmetRequirements: string[]; // Requirement ids
  stakeholderRows: { role: StakeholderRoleId; priority: string; concern: string; requirementId?: string }[];
  recommendedActions: RecommendedAction[];
}

export interface RecommendedAction {
  id: string;
  title: string;
  detail: string;
  /** Distinguish facts from recommendations from missing information (§10.2). */
  basis: "source_fact" | "recommendation" | "missing_information";
  roles: StakeholderRoleId[];
  requirementIds: string[];
  findingIds: string[];
  questionIds: string[];
  doneInVersion?: number;
}

// ------------------------------------------------------------------ rewrites

export type ValidationCheckKind = "number" | "currency" | "date" | "name" | "commitment";

export interface ValidationCheck {
  kind: ValidationCheckKind;
  label: string;
  before: string | null;
  after: string | null;
  status: "preserved" | "changed" | "added" | "missing";
}

export type RewriteStatus = "proposed" | "applied" | "dismissed";

export interface RewriteProposal {
  id: string;
  brochureId: string;
  pageId: string;
  blockId: string;
  findingId?: string;
  /** The natural-language instruction (prompt-based edit, §8.3). */
  instruction: string;
  before: Block;
  after: Block;
  changeSummary: string[];
  validation: { checks: ValidationCheck[]; requiresReview: boolean; note: string };
  status: RewriteStatus;
}

// ------------------------------------------------------------------ publish

export interface RoleEntryLink {
  role: StakeholderRoleId;
  label: string;
  /** Relative path, e.g. "/b/northwind?role=cfo". */
  path: string;
}

export interface PublishSettings {
  brochureId: string;
  shareToken: string;
  sharePath: string; // "/b/northwind"
  liveVersion: number;
  roleEntryLinks: RoleEntryLink[];
  expiresAt: ISODate | null;
  anonymousAccess: boolean;
  requireEmail: boolean;
  languages: string[]; // language codes
  analytics: "off" | "anonymous" | "pseudonymous";
  allowVoice: boolean;
  shareUnresolvedWithAuthor: boolean;
  /** Publish drawer options (absent on settings saved before the drawer existed). */
  distribution?: DistributionSettings;
}

export interface DistributionSettings {
  destination: "public" | "restricted" | "embed";
  access: "anyone" | "emails" | "invited";
  /** Readers allowed when access is "emails". */
  allowedEmails: string[];
  passwordProtected: boolean;
  /** Demo only: kept in this browser's storage, not a real secret. */
  password: string;
  disableDownload: boolean;
  disablePrint: boolean;
  personalisedJourneys: boolean;
  contextualChat: boolean;
  includeLatestApproved: boolean;
  keepPreviousInternal: boolean;
}

// ------------------------------------------------------------------ activity & connectors

export type ActivityKind =
  | "upload"
  | "analysis"
  | "friction"
  | "generate"
  | "edit"
  | "publish"
  | "reader"
  | "question"
  | "insight";

export interface ActivityEvent {
  id: string;
  at: ISODate;
  kind: ActivityKind;
  actor: string;
  text: string;
  href?: string;
  demo?: boolean;
}

export type ConnectorId = "paperflite" | "google_drive" | "salesforce";

export interface ConnectorInfo {
  id: ConnectorId;
  name: string;
  description: string;
  /** Items the simulated connection "finds" — fictional content only. */
  sampleItems: { id: string; title: string; filename: string; sizeBytes: number; updated: string }[];
}

export interface ConnectionState {
  status: "disconnected" | "connected";
  connectedAt?: ISODate;
  /** Always true: connectors other than upload are simulated. */
  simulated: true;
}
