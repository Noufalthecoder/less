/**
 * Typed client for the real pipeline endpoints the /app/live workspace uses
 * (shapes mirror apps/api/src/less_api/modules/*: see apps/api/BACKEND.md).
 */
import { API_URL, ApiError, api } from "@/lib/api";
import type { Block, Brochure, Document, Page } from "@/lib/types";

export const API_ORIGIN = API_URL.replace(/\/api\/v\d+$/, "");

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");
  const res = await fetch(path.startsWith("http") ? path : `${API_URL}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    let body: unknown;
    try {
      body = await res.json();
      const detail = (body as { detail?: unknown })?.detail;
      if (detail) message = typeof detail === "string" ? detail : JSON.stringify(detail);
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, message, body);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const enc = encodeURIComponent;

// ---- shapes ----

export interface LiveDocument extends Document {
  error?: string | null;
}

export interface Job {
  id: string;
  kind: string;
  status: "queued" | "running" | "succeeded" | "failed";
  error: string | null;
  created_at?: string;
  result?: Record<string, unknown> | null;
}

export interface Section {
  id: string;
  parent_id: string | null;
  title: string;
  level: number;
  ordinal: number;
  page_start: number | null;
  page_end: number | null;
  chunk_count: number;
}

export interface Requirement {
  id: string;
  requirement: string;
  status: "addressed" | "partial" | "gap";
  evidence_chunk_ids: string[];
  note: string | null;
}

export interface RoleCoverage {
  role: string;
  name: string;
  addressed: number;
  partial: number;
  gap: number;
  score: number;
  requirements: Requirement[];
}

export interface Intelligence {
  document_id: string;
  status: "not_started" | "pending" | "running" | "ready" | "failed" | string;
  stage: string | null;
  error: string | null;
  doc_type: string | null;
  summary: string | null;
  summary_chunk_ids: string[];
  key_facts: { text: string; kind: string; source_chunk_ids: string[] }[];
  sections: Section[];
  stakeholders: RoleCoverage[];
}

export interface FrictionFinding {
  id: string;
  section_title: string | null;
  chunk_id: string | null;
  page_number: number | null;
  category: string;
  severity: number;
  excerpt: string | null;
  explanation: string;
  treatment: string | null;
  affected_roles: string[];
  detector: string;
}

export interface FrictionReport {
  total: number;
  by_category: Record<string, number>;
  by_severity: Record<string, number>;
  findings: FrictionFinding[];
}

export interface Persona {
  id: string;
  name: string;
  needs: string[];
}

export interface VersionInfo {
  id: string;
  version: number;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  share_token: string | null;
}

export interface BrochureSummary {
  id: string;
  document_id: string;
  title: string;
  role: string | null;
  keywords: string[];
  status: string;
  generation_status: "pending" | "running" | "ready" | "failed";
  generation_error: string | null;
  updated_at: string | null;
  versions: VersionInfo[];
}

export interface Folder {
  document_id: string;
  filename: string;
  status: string;
  brochures: BrochureSummary[];
}

export interface LiveBrochure extends Brochure {
  generation_status?: "pending" | "running" | "ready" | "failed";
}

export interface GenerateResult {
  job_id: string;
  brochure_id: string;
  brochures: { brochure_id: string; job_id: string; role: string | null; title: string }[];
}

export interface PageCheck {
  block_id?: string;
  kind?: string;
  message?: string;
  [k: string]: unknown;
}

export interface PatchedPage extends Page {
  checks: PageCheck[];
}

export interface Published {
  share_token: string;
  version: number;
  share_url: string;
}

export interface Chunk {
  id: string;
  text: string;
  page_number: number | null;
  section: string | null;
}

export interface Analytics {
  brochure_id: string;
  sessions: number;
  views: number;
  questions: number;
  unsupported_answers: number;
  unresolved: number;
  feedback_helpful: number;
  pages?: { page_id: string; title: string | null; views: number; questions: number; avg_dwell_ms: number | null }[];
}

export interface Health {
  status: string;
  db: boolean;
  ollama: boolean;
}

// ---- calls ----

export const live = {
  health: () => call<Health>(`${API_ORIGIN}/healthz`),
  upload: (file: File) => api.uploadDocument(file) as Promise<LiveDocument>,
  documents: () => call<LiveDocument[]>("/documents"),
  document: (id: string) => call<LiveDocument>(`/documents/${enc(id)}`),
  jobs: (id: string) => call<Job[]>(`/documents/${enc(id)}/jobs`),
  reingest: (id: string) => call<unknown>(`/documents/${enc(id)}/ingest`, { method: "POST" }),
  intelligence: (id: string) => call<Intelligence>(`/documents/${enc(id)}/intelligence`),
  analyse: (id: string, roles?: string[]) =>
    call<unknown>(`/documents/${enc(id)}/analyse`, { method: "POST", body: JSON.stringify(roles?.length ? { roles } : {}) }),
  friction: (id: string) => call<FrictionReport>(`/documents/${enc(id)}/friction`),
  personas: () => call<Persona[]>("/stakeholders/personas"),
  generate: (id: string, body: { roles: string[]; keywords: string[]; max_pages?: number; title?: string }) =>
    call<GenerateResult>(`/documents/${enc(id)}/generate`, { method: "POST", body: JSON.stringify(body) }),
  folder: (id: string) => call<Folder>(`/documents/${enc(id)}/brochures`),
  brochure: (id: string, version?: number) =>
    call<LiveBrochure>(`/brochures/${enc(id)}${version ? `?version=${version}` : ""}`),
  versions: (id: string) => call<VersionInfo[]>(`/brochures/${enc(id)}/versions`),
  patchPage: (brochureId: string, pageId: string, patch: { title?: string; blocks?: Block[] }) =>
    call<PatchedPage>(`/brochures/${enc(brochureId)}/pages/${enc(pageId)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  publish: (id: string) => call<Published>(`/brochures/${enc(id)}/publish`, { method: "POST" }),
  chunk: (id: string) => call<Chunk>(`/evidence/chunks/${enc(id)}`),
  analytics: (id: string) => call<Analytics>(`/analytics/${enc(id)}`),
};

/** Human message for any thrown value (network down => hint to start the API). */
export function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof TypeError) return `Can't reach the API at ${API_URL}. Is it running?`;
  return e instanceof Error ? e.message : String(e);
}
