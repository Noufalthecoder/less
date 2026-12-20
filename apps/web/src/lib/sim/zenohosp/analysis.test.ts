import { ZH_FINDINGS, ZH_REQUIREMENTS } from "./analysis";
import { ZH_CHUNKS_BY_ID } from "./source";

describe("ZenoHosp Furrow AI analysis", () => {
  it("has unique finding ids", () => {
    expect(new Set(ZH_FINDINGS.map((f) => f.id)).size).toBe(ZH_FINDINGS.length);
  });

  it.each(ZH_FINDINGS.map((f) => [f.id, f]))("%s quotes its source chunk exactly", (_id, f) => {
    const chunk = ZH_CHUNKS_BY_ID[f.chunkId];
    expect(chunk, f.chunkId).toBeDefined();
    expect(chunk!.text).toContain(f.excerpt);
  });

  it("every requirement's evidence exists; gaps cite nothing", () => {
    for (const r of ZH_REQUIREMENTS) {
      for (const id of r.evidence) expect(ZH_CHUNKS_BY_ID[id], `${r.id} → ${id}`).toBeDefined();
      if (r.status === "gap") expect(r.evidence).toEqual([]);
      else expect(r.evidence.length).toBeGreaterThan(0);
    }
  });

  it("covers every stakeholder with at least one gap or partial", () => {
    for (const role of ["ceo", "pm", "dev"] as const) {
      const mine = ZH_REQUIREMENTS.filter((r) => r.role === role);
      expect(mine.length).toBeGreaterThanOrEqual(3);
      expect(mine.some((r) => r.status !== "addressed")).toBe(true);
    }
  });
});
