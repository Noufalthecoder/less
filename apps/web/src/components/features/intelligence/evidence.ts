/**
 * Evidence validation (blueprint §5.3) computed deterministically from the generated
 * brochure: which claims link to source passages, and whether the exact figures in each
 * linked claim can be found in the passages it cites.
 */
import { blockPlainText } from "@/lib/block-text";
import type { Block, BrochureVersion, SourceChunk } from "@/lib/sim/types";

import { extractFacts } from "./numberCheck";

const FACTUAL: Block["type"][] = ["text", "list", "table", "metric", "chart", "callout"];

export interface ClaimCheck {
  blockId: string;
  pageTitle: string;
  text: string;
  chunkIds: string[];
  /** Figures in the claim found verbatim (by value) in the cited passages. */
  verified: string[];
  /** Figures not found in the cited passages — derived or needing review. */
  unverified: string[];
}

export interface EvidenceSummary {
  claims: number;
  linked: number;
  unsupported: ClaimCheck[];
  figures: number;
  figuresVerified: number;
  needsReview: ClaimCheck[];
}

export function validateEvidence(version: BrochureVersion, chunksById: Record<string, SourceChunk>): EvidenceSummary {
  const checks: ClaimCheck[] = [];
  for (const page of version.pages) {
    for (const b of page.blocks) {
      if (!FACTUAL.includes(b.type)) continue;
      const text = blockPlainText(b);
      const sourceKeys = new Set(
        b.source_chunk_ids.flatMap((id) => extractFacts(chunksById[id]?.text ?? "").map((f) => f.key)),
      );
      const facts = extractFacts(text).filter((f) => f.kind !== "number" || f.value >= 10);
      const verified: string[] = [];
      const unverified: string[] = [];
      for (const f of facts) (sourceKeys.has(f.key) ? verified : unverified).push(f.raw);
      checks.push({ blockId: b.id, pageTitle: page.title, text, chunkIds: b.source_chunk_ids, verified, unverified });
    }
  }
  const linked = checks.filter((c) => c.chunkIds.length > 0);
  return {
    claims: checks.length,
    linked: linked.length,
    unsupported: checks.filter((c) => c.chunkIds.length === 0),
    figures: linked.reduce((n, c) => n + c.verified.length + c.unverified.length, 0),
    figuresVerified: linked.reduce((n, c) => n + c.verified.length, 0),
    needsReview: linked.filter((c) => c.unverified.length > 0),
  };
}
