import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/lib/sim/seed";
import type { ReaderQuestion, ReaderSession } from "@/lib/sim/types";
import { buildReport, isGroundedAnswer, mergeQuestions, SELLER_BANNED, sellerSuggestions } from "../model";

const liveQ = (over: Partial<ReaderQuestion> = {}): ReaderQuestion => ({
  id: "q_live_test",
  sessionId: "ses_live",
  brochureId: "northwind-proposal",
  version: 2,
  pageId: "pg_pricing",
  blockId: "blk_pr_table",
  role: "cfo",
  channel: "text",
  language: "en",
  text: "Is there a multi-year discount?",
  answer: "The document does not specify this.",
  citations: [],
  feedback: null,
  unresolved: true,
  askedAt: "2026-12-19T10:00:00+05:30",
  origin: "live",
  ...over,
});

const liveSession: ReaderSession = {
  id: "ses_live",
  brochureId: "northwind-proposal",
  version: 2,
  role: "cfo",
  readerName: "CFO · Live",
  priorities: ["Cost"],
  language: "en",
  startedAt: "2026-12-19T09:58:00+05:30",
  durationSec: 300,
  pagePath: ["pg_overview", "pg_pricing", "pg_impact", "pg_pricing", "pg_pricing"],
  device: "desktop",
};

describe("analytics merges live reader activity with the seed", () => {
  it("merges, de-duplicates and sorts newest first", () => {
    const seed2 = QUESTIONS.filter((q) => q.version === 2);
    const merged = mergeQuestions(QUESTIONS, [liveQ(), liveQ()], 2);
    expect(merged).toHaveLength(seed2.length + 1);
    expect(merged[0]).toMatchObject({ id: "q_live_test", origin: "live" });
    const times = merged.map((q) => Date.parse(q.askedAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("recomputes KPIs and page analytics with live questions and sessions", () => {
    const base = buildReport(2);
    const live = buildReport(2, { questions: [liveQ()], sessions: [liveSession], shared: ["q_live_test"] });
    expect(live.kpis.questions).toBe(base.kpis.questions + 1);
    expect(live.kpis.liveQuestions).toBe(1);
    expect(live.kpis.unresolved).toBe(base.kpis.unresolved + 1);
    expect(live.kpis.sharedWithSeller).toBe(1);
    expect(live.kpis.views).toBe(base.kpis.views + liveSession.pagePath.length);
    const pricing = (r: typeof base) => r.snapshot.pages.find((p) => p.pageId === "pg_pricing")!;
    expect(pricing(live).questions).toBe(pricing(base).questions + 1);
    expect(pricing(live).frictionScore).toBeGreaterThan(pricing(base).frictionScore);
    // live questions from another version don't leak in
    expect(buildReport(1, { questions: [liveQ()], sessions: [] }).kpis.liveQuestions).toBe(0);
  });

  it("does not count 'the document does not say' as a grounded answer", () => {
    expect(isGroundedAnswer({ answer: "The document does not specify this.", citations: ["chk_07_01"] })).toBe(false);
    expect(isGroundedAnswer({ answer: "No. Implementation is a separate one-time fee.", citations: ["chk_07_02"] })).toBe(true);
    expect(isGroundedAnswer({ answer: "Yes.", citations: [] })).toBe(false);
    const v1 = buildReport(1).kpis.groundedRate;
    const v2 = buildReport(2).kpis.groundedRate;
    expect(v2).toBeGreaterThan(v1);
  });
});

describe("seller view wording (blueprint §11)", () => {
  const cases = [
    buildReport(1),
    buildReport(2),
    buildReport(2, { questions: [liveQ()], sessions: [liveSession], shared: ["q_live_test"] }),
    buildReport(1, { questions: [], sessions: [{ ...liveSession, version: 1, pagePath: ["pg_pricing", "pg_pricing", "pg_pricing"] }] }),
  ];

  it("never claims the buyer is confused or will reject", () => {
    for (const r of cases) {
      const items = sellerSuggestions(r, 10);
      expect(items.length).toBeGreaterThan(0);
      for (const s of items) {
        expect(s.text).not.toMatch(/confus/i);
        expect(s.text).not.toMatch(/will reject/i);
        expect(s.text).not.toMatch(SELLER_BANNED);
        expect(s.text).toMatch(/It may be worth/);
      }
    }
  });

  it("phrases revisits cautiously, as in the blueprint example", () => {
    const texts = sellerSuggestions(buildReport(1), 10).map((s) => s.text);
    expect(texts.some((t) => /revisited the pricing section several times\. It may be worth clarifying/.test(t))).toBe(true);
  });
});
