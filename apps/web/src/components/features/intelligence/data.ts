/**
 * Read-only selectors over the simulation seed for the Document Intelligence + Furrow AI screens.
 * The seed is imported, never copied.
 */
import { CHUNKS_BY_ID, CONFLICTS, DOC_ID, FRICTION_FINDINGS, GAPS, REQUIREMENTS, SOURCE_CHUNKS, SOURCE_DOCUMENT } from "@/lib/sim/seed";
import type { SourceChunk, SourceDocument, SourcePage } from "@/lib/sim/types";

export { CHUNKS_BY_ID, CONFLICTS, FRICTION_FINDINGS, GAPS, REQUIREMENTS, SOURCE_CHUNKS, SOURCE_DOCUMENT };

export const SAMPLE_DOC_ID = DOC_ID;

export function isSampleDoc(docId: string): boolean {
  return docId === SOURCE_DOCUMENT.id;
}

export function getSourceDoc(docId: string): SourceDocument | null {
  return isSampleDoc(docId) ? SOURCE_DOCUMENT : null;
}

export const DOC_LABEL = "SRM Hospitals × ZenoHosp · Proposal";

/** Pages 1–12 are the original upload; page 13 is the author's addendum (added after v1). */
export const ORIGINAL_PAGES: SourcePage[] = SOURCE_DOCUMENT.pages.filter((p) => p.number <= SOURCE_DOCUMENT.pageCount);
export const ALL_PAGES: SourcePage[] = SOURCE_DOCUMENT.pages;

export function chunksOn(page: number): SourceChunk[] {
  return SOURCE_CHUNKS.filter((c) => c.page === page);
}

export function sectionOfChunk(chunkId: string): string | undefined {
  return CHUNKS_BY_ID[chunkId]?.sectionId;
}

export function chunkLabel(chunkId: string): string {
  const c = CHUNKS_BY_ID[chunkId];
  return c ? `p.${c.page} · ${c.section}` : chunkId;
}

/** Overview link that opens the viewer at a passage. */
export function passageHref(docId: string, chunkId: string): string {
  return `/app/documents/${encodeURIComponent(docId)}?chunk=${encodeURIComponent(chunkId)}`;
}
