import { readChatStream } from "./sse";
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

/** Abstraction so the reader can run against the real API or a mock (demo). */
export interface ReaderBackend {
  createSession(body: CreateSessionRequest): Promise<CreateSessionResponse>;
  chat(body: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamEvent>;
  feedback(body: FeedbackRequest): Promise<void>;
  events(body: ReaderEventsRequest): Promise<void>;
}

export const httpReaderBackend: ReaderBackend = {
  createSession: api.createSession,
  chat: streamChat,
  feedback: api.sendFeedback,
  events: api.sendEvents,
};
