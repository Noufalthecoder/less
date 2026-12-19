import { describe, expect, it } from "vitest";

import { compareFacts, extractFacts, formatIndian, parseAmount } from "../numberCheck";

describe("extractFacts", () => {
  it("parses Indian and western digit grouping to the same value", () => {
    expect(parseAmount("4,50,000")).toBe(450000);
    expect(parseAmount("450,000")).toBe(450000);
    expect(formatIndian(450000)).toBe("4,50,000");
  });

  it("reads ₹, INR and Rs amounts with lakh / crore multipliers", () => {
    const facts = extractFacts("Fees are ₹4,50,000 a year, INR 1.2 crore over the term and Rs. 75,000 for setup.");
    const money = facts.filter((f) => f.kind === "money");
    expect(money.map((f) => [f.currency, f.value])).toEqual([
      ["INR", 450000],
      ["INR", 12000000],
      ["INR", 75000],
    ]);
  });

  it("reads scaled bare amounts, percentages, durations and dates", () => {
    const facts = extractFacts("Go-live by 1 April 2026, 99.9% uptime, 30-day notice, 4.5 lakh seats, review in Q3 FY26.");
    const byKind = (k: string) => facts.filter((f) => f.kind === k).map((f) => f.normalized);
    expect(byKind("date")).toEqual(["2026-04-01", "Q3 FY26"]);
    expect(byKind("percent")).toEqual(["99.9%"]);
    expect(byKind("duration")).toEqual(["30 days"]);
    expect(facts.find((f) => f.kind === "number")?.value).toBe(450000);
  });

  it("treats day-first numeric dates as the same date as written-out ones", () => {
    const [a] = extractFacts("Signed on 01/04/2026.");
    const [b] = extractFacts("Signed on April 1, 2026.");
    expect(a?.key).toBe(b?.key);
  });
});

describe("compareFacts", () => {
  it("passes an unchanged rewrite", () => {
    const r = compareFacts("Pricing is ₹4,50,000 per year.", "You pay ₹4,50,000 each year.");
    expect(r.ok).toBe(true);
    expect(r.counts.preserved).toBe(1);
  });

  it("accepts ₹4,50,000 rewritten as ₹4.5 lakh as a reformat", () => {
    const r = compareFacts("Pricing is ₹4,50,000 per year.", "Pricing is ₹4.5 lakh per year.");
    expect(r.ok).toBe(true);
    expect(r.items[0]?.status).toBe("reformatted");
  });

  it("flags ₹4,50,000 → 4.5 lakh as a change because the currency was dropped", () => {
    const r = compareFacts("Pricing is ₹4,50,000 per year.", "Pricing is 4.5 lakh per year.");
    expect(r.ok).toBe(false);
    expect(r.items[0]?.status).toBe("changed");
    expect(r.items[0]?.note).toMatch(/currency dropped/i);
  });

  it("flags ₹4,50,000 → ₹45 lakh as a changed value", () => {
    const r = compareFacts("Pricing is ₹4,50,000 per year.", "Pricing is ₹45 lakh per year.");
    expect(r.ok).toBe(false);
    expect(r.items[0]).toMatchObject({ status: "changed" });
    expect(r.items[0]?.note).toContain("INR 4,50,000");
    expect(r.items[0]?.note).toContain("INR 45,00,000");
  });

  it("flags a dropped date and an introduced figure", () => {
    const r = compareFacts(
      "Implementation completes by 30 June 2026.",
      "Implementation completes quickly, with 20% faster onboarding.",
    );
    expect(r.ok).toBe(false);
    expect(r.counts.missing).toBe(1);
    expect(r.counts.added).toBe(1);
  });

  it("flags a changed SLA duration", () => {
    const r = compareFacts("Critical issues are answered within 4 hours.", "Critical issues are answered within 8 hours.");
    expect(r.ok).toBe(false);
    expect(r.items[0]?.status).toBe("changed");
  });

  it("reads durations written as words and catches a dropped one", () => {
    const r = compareFacts(
      "We expect the containment rate to exceed 30% within three months of go-live and first-response time on chat to fall below one minute.",
      "We expect more than 30% of conversations to be resolved without an agent within three months of go-live.",
    );
    expect(r.counts.preserved).toBe(2);
    expect(r.counts.missing).toBe(1);
    expect(r.items.find((i) => i.status === "missing")?.before?.normalized).toBe("1 minute");
  });

  it("matches 'twelve (12) months' with '12 months'", () => {
    const r = compareFacts("fees paid in the twelve (12) months preceding the claim", "fees paid in the previous 12 months");
    expect(r.ok).toBe(true);
    expect(r.items[0]?.status).toBe("reformatted");
  });
});
