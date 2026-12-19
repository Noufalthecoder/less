import { describe, expect, it } from "vitest";
import type { Block } from "@/lib/types";
import { canEditBlock, guardBlockChanges, lockInfo } from "./locks";

const pricing: Block = {
  id: "price",
  type: "table",
  content: { columns: ["Item", "Price"], rows: [["Implementation", "₹1,20,000"]] },
  source_chunk_ids: ["chk_07_01"],
  locked: true,
};
const intro: Block = { id: "intro", type: "text", content: { html: "<p>Hello</p>" }, source_chunk_ids: [], locked: false };
const none = new Set<string>();

describe("locked block guard", () => {
  it("explains why a pricing block is locked", () => {
    expect(lockInfo(pricing)).toMatchObject({ locked: true, owner: "Finance" });
    expect(lockInfo(intro).locked).toBe(false);
  });

  it("only allows edits to locked blocks after an explicit author unlock", () => {
    expect(canEditBlock(pricing, none)).toBe(false);
    expect(canEditBlock(pricing, new Set(["price"]))).toBe(true);
    expect(canEditBlock(intro, none)).toBe(true);
  });

  it("rejects content changes to a locked block and keeps the old value", () => {
    const edited: Block = { ...pricing, content: { ...pricing.content, rows: [["Implementation", "₹99"]] } };
    const r = guardBlockChanges([intro, pricing], [intro, edited], none);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.blockedIds).toEqual(["price"]);
    expect(r.blocks[1]).toBe(pricing);
  });

  it("restores a deleted locked block but allows reordering", () => {
    const del = guardBlockChanges([intro, pricing], [intro], none);
    expect(del.ok).toBe(false);
    expect(del.blocks.map((b) => b.id)).toEqual(["intro", "price"]);
    const reorder = guardBlockChanges([intro, pricing], [pricing, intro], none);
    expect(reorder).toEqual({ ok: true, blocks: [pricing, intro] });
  });

  it("allows the change once unlocked", () => {
    const edited: Block = { ...pricing, content: { ...pricing.content, caption: "Excl. GST" } };
    expect(guardBlockChanges([pricing], [edited], new Set(["price"])).ok).toBe(true);
  });
});
