/**
 * Shared API contract for LESS. (mirrors the FastAPI schemas under /api/v1).
 * Keep in sync with apps/api — field names are snake_case on purpose.
 */

export type BlockType = "heading" | "text" | "list" | "table" | "image" | "callout" | "metric" | "chart";

export interface HeadingContent {
  text: string;
  level: 1 | 2 | 3;
}
export interface TextContent {
  html: string;
}
export interface ListContent {
  items: string[];
  ordered: boolean;
}
export interface TableContent {
  columns: string[];
  rows: string[][];
  caption?: string;
}
export interface ImageContent {
  url: string;
  alt: string;
  caption?: string;
}
export type CalloutTone = "info" | "warning" | "success";
export interface CalloutContent {
  tone: CalloutTone;
  title: string;
  body: string;
}
export interface MetricContent {
  label: string;
  value: string;
  unit?: string;
  note?: string;
}
/**
 * bar / line / pie are plain charts. The rest are prebuilt brochure visuals:
 * donut (share of a total), progress (value against `max`), compare (first two points,
 * before → after), timeline (phases: `start` + `value` duration), funnel (shrinking
 * stages) and steps (an ordered pipeline; values optional).
 */
export type ChartKind = "bar" | "line" | "pie" | "donut" | "progress" | "compare" | "timeline" | "funnel" | "steps";
export interface ChartDatum {
  label: string;
  value: number;
  /** Short caption under the datum (timeline phase outcome, step detail). */
  note?: string;
  /** Timeline only: where the phase starts, in the same unit as `value`. */
  start?: number;
}
export interface ChartContent {
  kind: ChartKind;
  title: string;
  data: ChartDatum[];
  /** Unit shown next to values, e.g. "%", "weeks", "/ 5", "₹ lakh". */
  unit?: string;
  /** Progress only: the scale's top. Defaults to 100. */
  max?: number;
}

export interface BlockContentMap {
  heading: HeadingContent;
  text: TextContent;
  list: ListContent;
  table: TableContent;
  image: ImageContent;
  callout: CalloutContent;
  metric: MetricContent;
  chart: ChartContent;
}

interface BlockBase<T extends BlockType> {
  id: string;
  type: T;
  content: BlockContentMap[T];
  source_chunk_ids: string[];
  locked: boolean;
}

/** Discriminated union: narrowing on `type` narrows `content`. */
export type Block = { [T in BlockType]: BlockBase<T> }[BlockType];
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;

export interface Page {
  id: string;
  title: string;
  order: number;
  role_tags: string[];
  blocks: Block[];
}

export interface BrochureTheme {
  primary: string;
  font: string;
}

export type BrochureStatus = "draft" | "published";

export interface Brochure {
  id: string;
  title: string;
  version: number;
  status: BrochureStatus;
  theme: BrochureTheme;
  pages: Page[];
}

export type DocumentStatus = "uploaded" | "processing" | "ready" | "failed";

export interface Document {
  id: string;
  filename: string;
  mime_type: string;
  status: DocumentStatus;
  page_count: number | null;
  created_at: string;
}

export interface Citation {
  chunk_id: string;
  document_id: string;
  page_number: number | null;
  section: string | null;
  quote: string;
}

export interface Language {
  code: string;
  name: string;
}

// ---- Requests / responses ----

export interface GenerateResponse {
  job_id: string;
  brochure_id: string;
}

export interface PagePatch {
  title?: string;
  blocks?: Block[];
}

export interface PublishResponse {
  share_token: string;
  version: number;
}

export interface ShareResponse {
  brochure: Brochure;
  roles: string[];
  priorities: string[];
  languages: Language[];
}

export interface CreateSessionRequest {
  share_token: string;
  role?: string;
  priorities?: string[];
  language: string;
}

export interface CreateSessionResponse {
  session_id: string;
}

export interface ChatRequest {
  session_id: string;
  conversation_id?: string;
  page_id: string;
  block_id?: string;
  selected_text?: string;
  question: string;
  language: string;
}

export type FeedbackRating = "helpful" | "not_helpful" | "unclear";

export interface FeedbackRequest {
  session_id: string;
  message_id: string;
  rating: FeedbackRating;
}

export interface ReaderEvent {
  type: string;
  page_id?: string;
  block_id?: string;
  ts: string;
  data?: Record<string, unknown>;
}

export interface ReaderEventsRequest {
  session_id: string;
  events: ReaderEvent[];
}

// ---- Chat SSE events ----

export interface ChatMetaEvent {
  event: "meta";
  data: { conversation_id: string; message_id: string };
}
export interface ChatTokenEvent {
  event: "token";
  data: { text: string };
}
export interface ChatCitationsEvent {
  event: "citations";
  data: { items: Citation[] };
}
export interface ChatDoneEvent {
  event: "done";
  data: { grounded: boolean; unsupported: boolean };
}
export interface ChatErrorEvent {
  event: "error";
  data: { message: string };
}

export type ChatStreamEvent = ChatMetaEvent | ChatTokenEvent | ChatCitationsEvent | ChatDoneEvent | ChatErrorEvent;

export const DEFAULT_LANGUAGES: Language[] = [
  { code: "en", name: "English" },
  { code: "ml", name: "Malayalam" },
  { code: "ta", name: "Tamil" },
  { code: "hi", name: "Hindi" },
];
