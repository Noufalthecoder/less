import { describeBlock } from "@/components/brochure/blocks";
import type { Page } from "@/lib/types";
import { isUnsupported } from "../EvidencePanel";

export interface BlockRef {
  pageId: string;
  pageTitle: string;
  blockId: string;
  label: string;
}

export interface LockedChange extends BlockRef {
  kind: "changed" | "removed" | "unlocked";
}

const truncate = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Blocks that make a claim without linked source evidence. */
export function unsupportedBlocks(pages: Page[]): BlockRef[] {
  return pages.flatMap((p) =>
    p.blocks.filter(isUnsupported).map((b) => ({ pageId: p.id, pageTitle: p.title, blockId: b.id, label: truncate(describeBlock(b)) })),
  );
}

/** Locked blocks in the live version that the candidate changed, removed or unlocked. */
export function lockedChanges(live: Page[], candidate: Page[]): LockedChange[] {
  const cand = new Map(candidate.flatMap((p) => p.blocks.map((b) => [b.id, { b, p }] as const)));
  const out: LockedChange[] = [];
  for (const p of live)
    for (const b of p.blocks) {
      if (!b.locked) continue;
      const ref = { pageId: p.id, pageTitle: p.title, blockId: b.id, label: truncate(describeBlock(b)) };
      const hit = cand.get(b.id);
      if (!hit) out.push({ ...ref, kind: "removed" });
      else if (JSON.stringify(hit.b.content) !== JSON.stringify(b.content) || hit.b.type !== b.type) out.push({ ...ref, kind: "changed" });
      else if (!hit.b.locked) out.push({ ...ref, kind: "unlocked" });
    }
  return out;
}

export function countLocked(pages: Page[]): number {
  return pages.reduce((n, p) => n + p.blocks.filter((b) => b.locked).length, 0);
}
