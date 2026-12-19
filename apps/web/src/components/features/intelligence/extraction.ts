import type { SourceChunk } from "@/lib/sim/types";

import { extractFacts, type Fact } from "./numberCheck";

export interface ExtractedFact extends Fact {
  chunkId: string;
  page: number;
}

/** Every critical fact in the given chunks, deduplicated by (kind, raw) — first occurrence wins. */
export function factsInChunks(chunks: SourceChunk[]): ExtractedFact[] {
  const seen = new Set<string>();
  const out: ExtractedFact[] = [];
  for (const c of chunks) {
    for (const f of extractFacts(c.text)) {
      const k = `${f.kind}|${f.raw}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ ...f, chunkId: c.id, page: c.page });
    }
  }
  return out;
}

export interface Commitment {
  chunkId: string;
  page: number;
  section: string;
  sentence: string;
}

const COMMIT_RE =
  /\b(within|at least|valid until|fixed for|lasts|returns or deletes|provides|includes|billed|renewing|target|capped|proceeds when)\b/i;
const PAST_RE = /\b(was|were|rose|fell|handled|deployed|grew|has fallen)\b/i;

/** Sentences that commit the seller to a number, date or duration (SLAs, terms, deadlines). */
export function extractCommitments(chunks: SourceChunk[], limit = 8): Commitment[] {
  const out: Commitment[] = [];
  for (const c of chunks) {
    if (c.kind === "table") continue;
    const sentences = c.text.split(/(?<=\.)\s+(?=[A-Z"“])/);
    for (const s of sentences) {
      if (!COMMIT_RE.test(s) || PAST_RE.test(s)) continue;
      const facts = extractFacts(s).filter((f) => f.kind === "duration" || f.kind === "date" || f.kind === "percent" || f.kind === "money");
      if (facts.length === 0) continue;
      out.push({ chunkId: c.id, page: c.page, section: c.section, sentence: s.trim() });
      if (out.length >= limit) return out;
    }
  }
  return out;
}
