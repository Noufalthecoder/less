import { byPriority, countByCategory, datasetFor, frictionByPage, isAddressed } from "./model";

describe("Furrow AI dataset", () => {
  it("builds both sample documents, nothing else", () => {
    expect(datasetFor("zenohosp-brochure")?.findings).toHaveLength(11);
    expect(datasetFor("northwind-proposal")?.findings).toHaveLength(10);
    expect(datasetFor("upl_123")).toBeNull();
  });

  it("ZenoHosp readiness covers CEO, Product Manager and Developer", () => {
    const d = datasetFor("zenohosp-brochure")!;
    expect(d.readiness.map((r) => r.role)).toEqual(["CEO", "Product Manager", "Developer"]);
    expect(d.readiness.every((r) => r.gap >= 1)).toBe(true);
  });

  it("counts agree with the findings", () => {
    const d = datasetFor("zenohosp-brochure")!;
    expect(countByCategory(d.findings).reduce((n, c) => n + c.count, 0)).toBe(d.findings.length);
    expect(frictionByPage(d.findings, d.pageCount).reduce((n, p) => n + p.count, 0)).toBe(d.findings.length);
    expect(byPriority(d.findings)[0]!.severity).toBe(3);
  });

  it("a finding is addressed by an author decision or a later version", () => {
    const f = datasetFor("northwind-proposal")!.findings.find((x) => x.fixedInVersion == null)!;
    expect(isAddressed(f, "open")).toBe(false);
    expect(isAddressed(f, "dismissed")).toBe(true);
  });
});
