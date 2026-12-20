import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ReaderBackend } from "@/lib/api";
import { buildSimShare } from "@/lib/sim/reader-fixture";
import { BROCHURE_V2 } from "@/lib/sim/seed";
import { orderPagesForRole, parseRoleParam } from "./personalize";
import { ReaderExperience } from "./ReaderExperience";

const backend: ReaderBackend = {
  createSession: async () => ({ session_id: "s_test" }),
  chat: async function* () {
    return;
  },
  feedback: async () => {},
  events: async () => {},
};

describe("role personalisation", () => {
  it("keeps the opening page first, then pages tagged for the role, then the rest (stable)", () => {
    const journey = orderPagesForRole(BROCHURE_V2.pages, "cfo");
    const ids = journey.map((j) => j.page.id);
    const byOrder = [...BROCHURE_V2.pages].sort((a, b) => a.order - b.order);
    expect(ids[0]).toBe(byOrder[0]!.id);

    const tagged = byOrder.slice(1).filter((p) => p.role_tags.includes("CFO")).map((p) => p.id);
    const untagged = byOrder.slice(1).filter((p) => !p.role_tags.includes("CFO")).map((p) => p.id);
    expect(ids.slice(1)).toEqual([...tagged, ...untagged]);
    expect(tagged).toContain("pg_pricing");
    expect(journey.filter((j) => j.recommended).map((j) => j.page.id)).toEqual(
      byOrder.filter((p) => p.role_tags.includes("CFO")).map((p) => p.id),
    );
  });

  it("orders differently per role and keeps the original order without a role", () => {
    const cto = orderPagesForRole(BROCHURE_V2.pages, "cto").map((j) => j.page.id);
    expect(cto.indexOf("pg_security")).toBeLessThan(cto.indexOf("pg_pricing"));
    const none = orderPagesForRole(BROCHURE_V2.pages, null).map((j) => j.page.id);
    expect(none).toEqual([...BROCHURE_V2.pages].sort((a, b) => a.order - b.order).map((p) => p.id));
    expect(orderPagesForRole(BROCHURE_V2.pages, "other").map((j) => j.page.id)).toEqual(none);
  });

  it("parses ?role= by id or label, case-insensitively", () => {
    expect(parseRoleParam("cfo")).toBe("cfo");
    expect(parseRoleParam("CFO")).toBe("cfo");
    expect(parseRoleParam("Product Manager")).toBe("pm");
    expect(parseRoleParam(["procurement", "cto"])).toBe("procurement");
    expect(parseRoleParam("janitor")).toBeNull();
    expect(parseRoleParam(undefined)).toBeNull();
  });

  it("?role=cfo skips the welcome and opens a CFO journey", async () => {
    render(<ReaderExperience share={buildSimShare()} shareToken="northwind" backend={backend} initialRole="cfo" />);
    expect(screen.queryByText("What best describes your role?")).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Reading as CFO/i })).toBeInTheDocument();
    const tabs = screen.getAllByRole("button").filter((b) => b.closest('nav[aria-label="Pages"]'));
    expect(tabs[1]).toHaveTextContent("Pricing");
  });

  it("without ?role= shows the branded welcome with the role picker", () => {
    render(<ReaderExperience share={buildSimShare()} shareToken="northwind" backend={backend} />);
    expect(screen.getByText("What best describes your role?")).toBeInTheDocument();
    for (const r of ["CEO", "CFO", "CTO", "Product Manager", "Procurement", "Operations", "Other"]) {
      expect(screen.getByRole("button", { name: new RegExp(`^${r}`) })).toBeInTheDocument();
    }
    expect(screen.getByText(/Privacy\./)).toBeInTheDocument();
  });
});
