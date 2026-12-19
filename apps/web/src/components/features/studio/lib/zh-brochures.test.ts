import { blockPlainText } from "@/lib/block-text";
import { NOT_IN_SOURCE_PREFIX, ZH_PAGES } from "@/lib/sim/zenohosp/brochures";
import { chatTarget } from "../ChatEditPanel";
import { brochureMeta } from "./brochure-meta";
import { brochureStatus } from "./status";

const callouts = (role: keyof typeof ZH_PAGES) =>
  ZH_PAGES[role].flatMap((p) => p.blocks).flatMap((b) => (b.type === "callout" ? [b.content.title] : []));

describe("ZenoHosp stakeholder brochures", () => {
  it("has the agreed page counts and role tags", () => {
    expect(ZH_PAGES.ceo).toHaveLength(6);
    expect(ZH_PAGES.pm).toHaveLength(7);
    expect(ZH_PAGES.dev).toHaveLength(6);
    expect(ZH_PAGES.dev.every((p) => p.role_tags.includes("Developer"))).toBe(true);
  });

  it("marks what the source leaves out", () => {
    expect(callouts("dev")).toContain(`${NOT_IN_SOURCE_PREFIX}: hosting, security, APIs, data migration — ask ZenoHosp`);
    expect(callouts("ceo").some((t) => t.startsWith(NOT_IN_SOURCE_PREFIX) && /pricing/.test(t))).toBe(true);
  });

  it("invents no prices, percentages or uptime figures", () => {
    for (const pages of Object.values(ZH_PAGES))
      for (const b of pages.flatMap((p) => p.blocks)) {
        const t = blockPlainText(b);
        expect(t, b.id).not.toMatch(/₹|\bINR\b|\d+\s?%|uptime|99\.\d/i);
      }
  });

  it("resolves evidence and chat suggestions per brochure", () => {
    const m = brochureMeta("zenohosp-pm")!;
    expect(m.zhRole?.label).toBe("Product Manager");
    expect(m.chunkLabel("zh_07_03")).toBe("p. 7 · Smart product routing");
    expect(m.chatSuggestions.map((s) => s.label)).toContain("Explain FEFO in one line");
    expect(brochureMeta("northwind-proposal")?.isNorthwind).toBe(true);
    expect(brochureMeta("nope")).toBeNull();
  });

  it("chat edits the selected block, else the page's lead text", () => {
    const page = ZH_PAGES.ceo[0]!;
    expect(chatTarget(page, null)?.block.type).toBe("text");
    expect(chatTarget(page, null)?.scope).toBe("page");
    const callout = page.blocks.find((b) => b.type === "callout")!;
    expect(chatTarget(page, callout)).toMatchObject({ scope: "block", block: { id: callout.id } });
  });

  it("describes publish status", () => {
    expect(brochureStatus(0, 1, false).label).toBe("Draft");
    expect(brochureStatus(1, 1, false).label).toBe("Live · v1");
    expect(brochureStatus(1, 2, false).label).toBe("Live v1 · edited, unpublished");
  });
});
