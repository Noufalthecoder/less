import { describeBlock } from "@/components/brochure/blocks";
import type { Block } from "@/lib/types";

/** Short human label for a block, as shown in context chips, citations and analytics. */
export function blockLabel(b: Block, max = 80): string {
  const s = b.type === "table" ? `Table · ${b.content.columns.join(", ")}` : describeBlock(b);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
