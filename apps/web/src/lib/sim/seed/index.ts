/**
 * The seed dataset for use case 1 (Meridian Multispeciality Hospital × ZenoHosp). Import from here:
 *
 *   import { SOURCE_DOCUMENT, BROCHURE_V2, QUESTIONS, citationFor } from "@/lib/sim/seed";
 *
 * Everything is static and immutable; mutable demo state lives in `@/lib/sim/store`.
 */
import type { Citation } from "@/lib/types";
import { DOC_ID } from "../constants";
import type { ChunkId, SourceChunk } from "../types";
import { CHUNKS_BY_ID } from "./source";

export * from "./source";
export * from "./stakeholders";
export * from "./friction";
export * from "./brochure";
export * from "./reader";
export * from "./analytics";
export * from "./insights";
export * from "../constants";

export function getChunk(id: ChunkId): SourceChunk | undefined {
  return CHUNKS_BY_ID[id];
}

/** "p. 7 · 7.3 Usage" — the short evidence label used by <EvidenceChip/>. */
export function chunkLabel(id: ChunkId): string {
  const c = CHUNKS_BY_ID[id];
  if (!c) return id;
  return c.origin === "author_addendum" ? `Addendum · ${c.section}` : `p. ${c.page} · ${c.section}`;
}

/** Convert a chunk id into the API Citation shape used by the reader chat. */
export function citationFor(id: ChunkId): Citation | undefined {
  const c = CHUNKS_BY_ID[id];
  if (!c) return undefined;
  return { chunk_id: c.id, document_id: DOC_ID, page_number: c.page, section: c.section, quote: c.text };
}

export function citationsFor(ids: ChunkId[]): Citation[] {
  return ids.map(citationFor).filter((c): c is Citation => !!c);
}
