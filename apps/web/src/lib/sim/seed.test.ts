import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ANALYTICS_V1,
  ANALYTICS_V2,
  BROCHURE_V1,
  BROCHURE_V2,
  CHUNKS_BY_ID,
  COLLECTIVE_INSIGHT,
  CONFLICTS,
  FRICTION_FINDINGS,
  GAPS,
  MONEY,
  PAYBACK_MONTHS,
  QUESTIONS,
  REQUIREMENTS,
  REQUIREMENTS_BY_ID,
  REWRITE_PROPOSALS,
  SEATS_PER_YEAR,
  SESSIONS,
  SOURCE_CHUNKS,
  SOURCE_DOCUMENT,
  STAKEHOLDERS,
  YEAR1_TOTAL,
  inr,
} from "./seed";
import { northwindShare } from "./reader-fixture";

const has = (id: string) => !!CHUNKS_BY_ID[id];

describe("seed consistency", () => {
  it("has ~40 unique source chunks across 12 pages plus an addendum", () => {
    const source = SOURCE_CHUNKS.filter((c) => c.origin === "source");
    expect(source.length).toBeGreaterThanOrEqual(36);
    expect(new Set(SOURCE_CHUNKS.map((c) => c.id)).size).toBe(SOURCE_CHUNKS.length);
    expect(new Set(source.map((c) => c.page)).size).toBe(SOURCE_DOCUMENT.pageCount);
    SOURCE_DOCUMENT.sections.forEach((s) => s.chunkIds.forEach((id) => expect(has(id)).toBe(true)));
    SOURCE_DOCUMENT.keyFacts.forEach((f) => expect(has(f.chunkId)).toBe(true));
  });

  it("every brochure block's chunk ids exist", () => {
    for (const v of [BROCHURE_V1, BROCHURE_V2]) {
      for (const p of v.pages) {
        for (const b of p.blocks) b.source_chunk_ids.forEach((id) => expect(has(id), `${v.version}/${b.id} → ${id}`).toBe(true));
      }
      expect(new Set(v.pages.map((p) => p.order)).size).toBe(v.pages.length);
    }
    expect(BROCHURE_V1.pages.length).toBeGreaterThanOrEqual(7);
    expect(BROCHURE_V2.pages.length).toBeLessThanOrEqual(9);
  });

  it("v1 only cites the original source; pricing and terms are locked", () => {
    BROCHURE_V1.pages.forEach((p) => p.blocks.forEach((b) => b.source_chunk_ids.forEach((id) => expect(CHUNKS_BY_ID[id]!.origin).toBe("source"))));
    for (const v of [BROCHURE_V1, BROCHURE_V2]) {
      const pricing = v.pages.find((p) => p.id === "pg_pricing")!;
      pricing.blocks.filter((b) => b.type !== "heading").forEach((b) => expect(b.locked).toBe(true));
      expect(v.pages.find((p) => p.id === "pg_terms")!.blocks.find((b) => b.id === "blk_te_table")!.locked).toBe(true);
    }
  });

  it("role tags match the reader's role labels", () => {
    const labels = new Set(STAKEHOLDERS.map((s) => s.label));
    for (const v of [BROCHURE_V1, BROCHURE_V2]) v.pages.forEach((p) => p.role_tags.forEach((t) => expect(labels.has(t)).toBe(true)));
    STAKEHOLDERS.forEach((s) => expect(northwindShare.roles).toContain(s.label));
  });

  it("every requirement evidence id exists, gaps have no evidence", () => {
    for (const r of REQUIREMENTS) {
      r.evidence.forEach((id) => expect(has(id)).toBe(true));
      r.afterRevision?.evidence.forEach((id) => expect(has(id)).toBe(true));
      if (r.status === "gap") expect(r.evidence).toEqual([]);
    }
    GAPS.forEach((g) => expect(REQUIREMENTS_BY_ID[g.requirementId]?.status).toBe("gap"));
    CONFLICTS.forEach((c) => c.chunkIds.forEach((id) => expect(has(id)).toBe(true)));
    STAKEHOLDERS.forEach((s) => expect(s.requirements.length).toBeGreaterThan(0));
    expect(new Set(REQUIREMENTS.map((r) => r.status))).toEqual(new Set(["addressed", "partial", "gap"]));
  });

  it("friction findings point at real chunks and quote them exactly", () => {
    expect(FRICTION_FINDINGS.length).toBeGreaterThanOrEqual(8);
    for (const f of FRICTION_FINDINGS) {
      expect(has(f.chunkId)).toBe(true);
      expect(CHUNKS_BY_ID[f.chunkId]!.text).toContain(f.excerpt);
    }
  });

  it("questions reference real sessions, pages, blocks and chunks", () => {
    const sessions = new Map(SESSIONS.map((s) => [s.id, s]));
    for (const q of QUESTIONS) {
      const s = sessions.get(q.sessionId)!;
      expect(s).toBeDefined();
      const v = q.version === 1 ? BROCHURE_V1 : BROCHURE_V2;
      const page = v.pages.find((p) => p.id === q.pageId);
      expect(page, q.id).toBeDefined();
      expect(page!.blocks.some((b) => b.id === q.blockId), `${q.id} block ${q.blockId}`).toBe(true);
      q.citations.forEach((id) => expect(has(id)).toBe(true));
      s.pagePath.forEach((pid) => expect(v.pages.some((p) => p.id === pid)).toBe(true));
    }
    expect(QUESTIONS.filter((q) => q.version === 1).length).toBe(25);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });

  it("analytics agree with the question log and v2 shows less pricing friction", () => {
    expect(ANALYTICS_V1.totals.questions).toBe(QUESTIONS.filter((q) => q.version === 1).length);
    expect(ANALYTICS_V1.totals.unresolved).toBe(QUESTIONS.filter((q) => q.version === 1 && q.unresolved).length);
    const pr1 = ANALYTICS_V1.pages.find((p) => p.pageId === "pg_pricing")!;
    const pr2 = ANALYTICS_V2.pages.find((p) => p.pageId === "pg_pricing")!;
    expect(pr2.unresolved).toBeLessThan(pr1.unresolved);
    expect(pr2.frictionScore).toBeLessThan(pr1.frictionScore);
    expect(ANALYTICS_V2.totals.unresolved).toBeLessThan(ANALYTICS_V1.totals.unresolved);
    expect(ANALYTICS_V1.demo && ANALYTICS_V2.demo).toBe(true);
  });

  it("insight and rewrite references resolve", () => {
    const qids = new Set(QUESTIONS.map((q) => q.id));
    const fids = new Set(FRICTION_FINDINGS.map((f) => f.id));
    COLLECTIVE_INSIGHT.unmetRequirements.forEach((id) => expect(REQUIREMENTS_BY_ID[id]).toBeDefined());
    COLLECTIVE_INSIGHT.conflicts.forEach((id) => expect(CONFLICTS.some((c) => c.id === id)).toBe(true));
    for (const a of COLLECTIVE_INSIGHT.recommendedActions) {
      a.questionIds.forEach((id) => expect(qids.has(id)).toBe(true));
      a.findingIds.forEach((id) => expect(fids.has(id)).toBe(true));
      a.requirementIds.forEach((id) => expect(REQUIREMENTS_BY_ID[id]).toBeDefined());
    }
    for (const r of REWRITE_PROPOSALS) {
      expect(r.before.id).toBe(r.blockId);
      r.after.source_chunk_ids.forEach((id) => expect(has(id)).toBe(true));
    }
  });

  it("money is derived from constants", () => {
    expect(SEATS_PER_YEAR).toBe(MONEY.seatPerAgentPerMonth * MONEY.agentSeats * 12);
    expect(YEAR1_TOTAL).toBe(1_434_000);
    expect(inr(MONEY.platformLicencePerYear)).toBe("₹4,50,000");
    expect(PAYBACK_MONTHS).toBe(4.5);
    // the licence price appears in the source text exactly as formatted
    expect(CHUNKS_BY_ID["chk_07_01"]!.text).toContain(inr(MONEY.platformLicencePerYear));
  });

  it("no seed file hard-codes a rupee amount (use inr(MONEY.x))", () => {
    const dir = join(__dirname, "seed");
    const files = readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    files.push("../reader-fixture.ts");
    for (const f of files) {
      const src = readFileSync(join(dir, f), "utf8");
      expect(src.match(/₹\s?\d/g), f).toBeNull();
      expect(src.match(/\b4,50,000\b|\b1,20,000\b|\b450000\b|\b120000\b/g), f).toBeNull();
    }
  });
});
