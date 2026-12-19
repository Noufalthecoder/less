import type { ResolvedCitation } from "@/components/chat/ChatPanel";
import { blockPlainText } from "@/lib/block-text";
import type { SourceChunk } from "@/lib/sim/types";
import type { Citation, Page } from "@/lib/types";
import { blockLabel } from "./block-label";

export type BrochureCitation = ResolvedCitation & { pageId?: string; blockId?: string };

const clip = (s: string, n = 220) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * Map a chat citation onto the brochure the reader is looking at, so it renders as a
 * "p. 3 · Pricing" chip that scrolls to the cited block. Handles:
 *  - live API citations: chunk_id = block id (or "<pageId>:context"), section = page id
 *  - seed citations: chunk_id = source chunk id → the block that cites that chunk
 * `pages` is in the reader's (personalised) order, so page numbers match the page tabs.
 */
export function resolveBrochureCitation(
  c: Citation,
  pages: Page[],
  chunks: Record<string, SourceChunk> = {},
): BrochureCitation | null {
  const n = (pageId: string) => pages.findIndex((p) => p.id === pageId) + 1;

  for (const p of pages) {
    const b = p.blocks.find((x) => x.id === c.chunk_id);
    if (b) {
      return {
        key: b.id,
        page: `p. ${n(p.id)}`,
        section: `${p.title} · ${blockLabel(b, 40)}`,
        quote: clip(blockPlainText(b)),
        navigable: true,
        pageId: p.id,
        blockId: b.id,
      };
    }
  }

  const chunk = chunks[c.chunk_id];
  if (chunk) {
    const p = pages.find((pg) => pg.blocks.some((b) => b.source_chunk_ids.includes(chunk.id)));
    const b = p?.blocks.find((x) => x.source_chunk_ids.includes(chunk.id));
    return {
      key: chunk.id,
      page: p ? `p. ${n(p.id)}` : `Source p. ${chunk.page}`,
      section: p ? `${p.title} · ${chunk.section}` : chunk.section,
      quote: clip(chunk.text),
      navigable: !!p,
      pageId: p?.id,
      blockId: b?.id,
    };
  }

  const pageId = c.section ?? c.chunk_id.split(":")[0];
  const p = pages.find((pg) => pg.id === pageId);
  if (p) {
    return { key: p.id, page: `p. ${n(p.id)}`, section: p.title, quote: c.quote ? clip(c.quote) : undefined, navigable: true, pageId: p.id };
  }
  return {
    key: c.chunk_id,
    page: c.page_number != null ? `p. ${c.page_number}` : undefined,
    section: c.section ?? "Source",
    quote: c.quote ? clip(c.quote) : undefined,
    navigable: false,
  };
}
