import { readChatStream, SSEParser, type RawSSEMessage } from "./sse";
import type {
  Brochure,
  ChatRequest,
  ChatStreamEvent,
  CreateSessionRequest,
  CreateSessionResponse,
  Document,
  FeedbackRequest,
  GenerateResponse,
  Page,
  PagePatch,
  PublishResponse,
  ReaderEventsRequest,
  ShareResponse,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let body: unknown;
  let message = `${res.status} ${res.statusText}`;
  try {
    body = await res.json();
    if (body && typeof body === "object" && "detail" in body) {
      const detail = (body as { detail: unknown }).detail;
      message = typeof detail === "string" ? detail : JSON.stringify(detail);
    }
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(res.status, message, body);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  // Documents
  uploadDocument(file: File): Promise<Document> {
    const fd = new FormData();
    fd.append("file", file);
    return request<Document>("/documents", { method: "POST", body: fd });
  },
  listDocuments: () => request<Document[]>("/documents"),
  getDocument: (id: string) => request<Document>(`/documents/${encodeURIComponent(id)}`),
  generateBrochure: (documentId: string) =>
    request<GenerateResponse>(`/documents/${encodeURIComponent(documentId)}/generate`, { method: "POST" }),

  // Brochures
  getBrochure: (id: string) => request<Brochure>(`/brochures/${encodeURIComponent(id)}`),
  updatePage: (brochureId: string, pageId: string, patch: PagePatch) =>
    request<Page>(`/brochures/${encodeURIComponent(brochureId)}/pages/${encodeURIComponent(pageId)}`, {
      method: "PATCH",
      body: json(patch),
    }),
  publishBrochure: (id: string) =>
    request<PublishResponse>(`/brochures/${encodeURIComponent(id)}/publish`, { method: "POST" }),

  // Reader
  getShare: (token: string) => request<ShareResponse>(`/share/${encodeURIComponent(token)}`),
  createSession: (body: CreateSessionRequest) =>
    request<CreateSessionResponse>("/reader/sessions", { method: "POST", body: json(body) }),
  sendFeedback: (body: FeedbackRequest) =>
    request<void>("/reader/feedback", { method: "POST", body: json(body) }),
  sendEvents: (body: ReaderEventsRequest) =>
    request<void>("/reader/events", { method: "POST", body: json(body) }),
};

/** POST /chat and stream typed SSE events. */
export async function* streamChat(body: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamEvent> {
  const res = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: json(body),
    signal,
  });
  if (!res.ok) throw await parseError(res);
  if (!res.body) throw new ApiError(res.status, "Empty response stream");
  yield* readChatStream(res.body, signal);
}

export interface TranscribeResult {
  text: string;
  language: string | null;
}

export interface SpeakRequest {
  session_id: string;
  text: string;
  language: "en" | "ml" | "ta" | "hi";
  style: "professional" | "conversational" | "technical";
}

/** POST /voice/transcribe (multipart audio) -> text. */
export async function transcribeAudio(sessionId: string, audio: Blob, language?: string): Promise<TranscribeResult> {
  const fd = new FormData();
  fd.append("session_id", sessionId);
  if (language) fd.append("language", language);
  fd.append("file", audio, audio.type.includes("ogg") ? "audio.ogg" : "audio.webm");
  return request<TranscribeResult>("/voice/transcribe", { method: "POST", body: fd });
}

/** POST /voice/speak -> WAV audio. */
export async function speakText(body: SpeakRequest): Promise<Blob> {
  const res = await fetch(`${API_URL}/voice/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/wav" },
    body: json(body),
  });
  if (!res.ok) throw await parseError(res);
  return res.blob();
}

export interface VoiceStatus {
  provider: "ml" | "openai" | "none";
  stt: boolean;
  tts: boolean;
}

/** GET /voice/status: which server speech backend is usable (the browser fills the gaps). */
export async function voiceStatus(): Promise<VoiceStatus> {
  return request<VoiceStatus>("/voice/status");
}

/** Abstraction so the reader can run against the real API or a mock (demo). */
export interface ReaderBackend {
  createSession(body: CreateSessionRequest): Promise<CreateSessionResponse>;
  chat(body: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamEvent>;
  feedback(body: FeedbackRequest): Promise<void>;
  events(body: ReaderEventsRequest): Promise<void>;
  /** Voice agent (optional: the demo mock has none, so the mic is hidden there). */
  transcribe?(sessionId: string, audio: Blob, language?: string): Promise<TranscribeResult>;
  speak?(body: SpeakRequest): Promise<Blob>;
  /** Server voice availability; when a side is off the browser's own speech is used. */
  voiceStatus?(): Promise<VoiceStatus>;
}

export const httpReaderBackend: ReaderBackend = {
  createSession: api.createSession,
  chat: streamChat,
  feedback: api.sendFeedback,
  events: api.sendEvents,
  transcribe: transcribeAudio,
  speak: speakText,
  voiceStatus,
};

// ---- Prompt-based rewrite (POST /rewrite, SSE: token* -> done | error) ----

export type RewritePreserve = "numbers" | "dates" | "commitments" | "names";

export interface RewriteRequest {
  text: string;
  instruction: string;
  role?: string;
  preserve?: RewritePreserve[];
}

/** Deterministic server-side checks comparing the rewrite with the original. */
export interface RewriteChecks {
  numbers_preserved: boolean;
  dates_preserved: boolean;
  currency_preserved: boolean;
  /** Commitment wording ("one-time", "billed separately", SLA…) kept verbatim. */
  commitments_preserved?: boolean;
  /** Values/terms in the original that the rewrite lost or changed (as written, e.g. "INR 1,20,000"). */
  missing: string[];
  /** Values that appear only in the rewrite. */
  added: string[];
}

export type RewriteStreamEvent =
  | { event: "token"; data: { text: string } }
  | { event: "done"; data: { text: string; checks: RewriteChecks } }
  | { event: "error"; data: { message: string } };

/** Convert a raw SSE message into a typed rewrite event; null for unknown/malformed messages. */
export function toRewriteEvent(msg: RawSSEMessage): RewriteStreamEvent | null {
  let data: unknown;
  try {
    data = msg.data ? JSON.parse(msg.data) : null;
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (msg.event === "token" && typeof d.text === "string") return { event: "token", data: { text: d.text } };
  if (msg.event === "error") return { event: "error", data: { message: String(d.message ?? "Rewrite failed") } };
  if (msg.event === "done" && typeof d.text === "string" && d.checks && typeof d.checks === "object") {
    const c = d.checks as Partial<RewriteChecks>;
    return {
      event: "done",
      data: {
        text: d.text,
        checks: {
          numbers_preserved: c.numbers_preserved === true,
          dates_preserved: c.dates_preserved === true,
          currency_preserved: c.currency_preserved === true,
          commitments_preserved: c.commitments_preserved === undefined ? undefined : c.commitments_preserved === true,
          missing: Array.isArray(c.missing) ? c.missing.map(String) : [],
          added: Array.isArray(c.added) ? c.added.map(String) : [],
        },
      },
    };
  }
  return null;
}

/** Read a rewrite SSE body and yield typed events. */
export async function* readRewriteStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<RewriteStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = new SSEParser();
  const emit = function* (msgs: RawSSEMessage[]) {
    for (const m of msgs) {
      const ev = toRewriteEvent(m);
      if (ev) yield ev;
    }
  };
  try {
    while (true) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      yield* emit(parser.push(decoder.decode(value, { stream: true })));
    }
    yield* emit(parser.push(decoder.decode()));
    yield* emit(parser.flush());
  } finally {
    reader.releaseLock();
  }
}

/** POST /rewrite and stream typed SSE events. Throws ApiError / TypeError when unreachable. */
export async function* streamRewrite(body: RewriteRequest, signal?: AbortSignal): AsyncGenerator<RewriteStreamEvent> {
  const res = await fetch(`${API_URL}/rewrite`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: json({ preserve: ["numbers", "dates", "commitments"], ...body }),
    signal,
  });
  if (!res.ok) throw await parseError(res);
  if (!res.body) throw new ApiError(res.status, "Empty response stream");
  yield* readRewriteStream(res.body, signal);
}
