import { generatingHref, keywordsFor, parseGenerating } from "./params";

const from = (qs: string) => {
  const p = new URLSearchParams(qs);
  return parseGenerating((k) => p.get(k));
};

describe("generating params", () => {
  it("round-trips roles and keywords", () => {
    const href = generatingHref({ doc: "zenohosp-brochure", roles: ["ceo", "dev"], keywords: ["One OS", "Event flow"], update: false, client: "" });
    expect(href).toBe("/app/brochures/generating?doc=zenohosp-brochure&roles=ceo,dev&kw=One+OS,Event+flow");
    expect(from(href.split("?")[1]!)).toEqual({ doc: "zenohosp-brochure", roles: ["ceo", "dev"], keywords: ["One OS", "Event flow"], update: false, client: "" });
    const v2 = generatingHref({ doc: "zenohosp-brochure", roles: ["pm"], keywords: [], update: true });
    expect(from(v2.split("?")[1]!).update).toBe(true);
  });

  it("falls back to every brochure (three stakeholders + general) for a missing or invalid query", () => {
    expect(from("").roles).toEqual(["ceo", "pm", "dev", "general"]);
    expect(from("roles=cfo,,x").roles).toEqual(["ceo", "pm", "dev", "general"]);
    expect(from("").keywords).toEqual(keywordsFor(["ceo", "pm", "dev", "general"]));
  });

  it("keeps role order canonical and drops duplicates", () => {
    expect(from("roles=dev,ceo,dev&kw=a,a,,b").roles).toEqual(["ceo", "dev"]);
    expect(from("roles=dev,ceo,dev&kw=a,a,,b").keywords).toEqual(["a", "b"]);
  });
});
