import { describe, expect, it } from "vitest";
import type { Block, Page } from "@/lib/types";
import { compareFacts, diffBlocks, diffPages, extractFacts, factsAcrossVersions, similarity, wordDiff } from "./diff";

const text = (id: string, html: string, locked = false): Block => ({
  id,
  type: "text",
  content: { html },
  source_chunk_ids: [],
  locked,
});
const page = (id: string, blocks: Block[], title = id): Page => ({ id, title, order: 0, role_tags: [], blocks });

describe("wordDiff", () => {
  it("marks inserted and deleted words", () => {
    const d = wordDiff("Implementation is billed separately", "Implementation is charged separately");
    expect(d).toEqual([
      { op: "same", text: "Implementation is" },
      { op: "del", text: "billed" },
      { op: "add", text: "charged" },
      { op: "same", text: "separately" },
    ]);
  });

  it("reconstructs both sides", () => {
    const a = "The licence includes standard usage of the AI assistant.";
    const b = "The licence includes up to 25,000 conversations per month.";
    const d = wordDiff(a, b);
    expect(d.filter((s) => s.op !== "add").map((s) => s.text).join(" ")).toBe(a);
    expect(d.filter((s) => s.op !== "del").map((s) => s.text).join(" ")).toBe(b);
  });

  it("handles empty input and similarity", () => {
    expect(wordDiff("", "")).toEqual([]);
    expect(wordDiff("", "new words")).toEqual([{ op: "add", text: "new words" }]);
    expect(similarity(wordDiff("a b c", "a b c"))).toBe(1);
    expect(similarity(wordDiff("a b", "c d"))).toBe(0);
  });
});

describe("facts", () => {
  it("treats Indian and Western grouping as the same value", () => {
    expect(compareFacts("Implementation: ₹1,20,000 one-time", "Implementation: INR 120,000 one-time")).toEqual({
      missing: [],
      added: [],
    });
  });

  it("flags a changed amount with its currency", () => {
    const r = compareFacts("Billed at ₹1,20,000.", "Billed at ₹1,25,000.");
    expect(r.missing.map((f) => f.raw)).toEqual(["₹1,20,000"]);
    expect(r.added.map((f) => f.raw)).toEqual(["₹1,25,000"]);
  });

  it("extracts percentages and dates", () => {
    const raws = extractFacts("Deflection 35% by 22 March 2027 for 60 agents").map((f) => f.raw);
    expect(raws).toContain("35%");
    expect(raws).toContain("22 March 2027");
    expect(raws).toContain("60");
  });

  it("ignores technical identifiers", () => {
    expect(extractFacts("AES-256, TLS 1.2+, ISO/IEC 27001, OAuth 2.0, Year-1 total").map((f) => f.raw)).toEqual([]);
  });
});

describe("diffBlocks / diffPages", () => {
  it("classifies added, removed, changed and same blocks", () => {
    const before = [text("a", "<p>Alpha</p>"), text("b", "<p>Beta ₹100</p>"), text("c", "<p>Gamma</p>")];
    const after = [text("a", "<p>Alpha</p>"), text("b", "<p>Beta ₹200</p>"), text("d", "<p>Delta</p>")];
    const d = diffBlocks(before, after);
    expect(d.map((x) => [x.id, x.status])).toEqual([
      ["a", "same"],
      ["b", "changed"],
      ["c", "removed"],
      ["d", "added"],
    ]);
    expect(d[1]?.facts?.missing.map((f) => f.raw)).toEqual(["₹100"]);
  });

  it("detects added/removed pages and fact changes across versions", () => {
    const v1 = [page("p1", [text("a", "<p>Price ₹4,50,000</p>")]), page("old", [text("x", "<p>Old</p>")])];
    const v2 = [page("p1", [text("a", "<p>Price ₹4,50,000 per year</p>")]), page("new", [text("y", "<p>Payback 4.5 months</p>")])];
    const pages = diffPages(v1, v2);
    expect(pages.map((p) => [p.id, p.status])).toEqual([
      ["p1", "changed"],
      ["new", "added"],
      ["old", "removed"],
    ]);
    const facts = factsAcrossVersions(v1, v2);
    expect(facts).toEqual([{ pageTitle: "new", blockId: "y", kind: "added", before: [], after: ["4.5"] }]);
  });
});
