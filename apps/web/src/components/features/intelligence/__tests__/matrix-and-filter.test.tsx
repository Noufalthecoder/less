import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FRICTION_FINDINGS, REQUIREMENTS, STAKEHOLDERS } from "@/lib/sim/seed";
import type { StakeholderRoleId } from "@/lib/sim/types";

import { DEFAULT_FILTER, filterFindings, frictionBySection } from "../meta";
import { RequirementMatrix, type RoleInfo } from "../RequirementMatrix";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/app/documents/x/intelligence" }));

const ROLES = Object.fromEntries(STAKEHOLDERS.map((s) => [s.role, { label: s.label, person: s.person.name, priorities: s.priorities }])) as Record<
  StakeholderRoleId,
  RoleInfo
>;

describe("RequirementMatrix", () => {
  it("renders every requirement with its source status", () => {
    render(<RequirementMatrix docId="northwind-proposal" requirements={REQUIREMENTS} roles={ROLES} view="source" statusFilter="all" />);
    for (const r of REQUIREMENTS) {
      const cell = screen.getByTestId(`req-${r.id}`);
      expect(cell).toHaveAttribute("data-status", r.status);
      expect(within(cell).getByText(r.status === "gap" ? "Gap" : r.status === "partial" ? "Partial" : "Addressed")).toBeInTheDocument();
    }
    // gaps have no evidence chips and say so
    const gap = REQUIREMENTS.find((r) => r.status === "gap")!;
    expect(within(screen.getByTestId(`req-${gap.id}`)).getByText("Not established in source")).toBeInTheDocument();
    // all six roles are rows
    expect(screen.getAllByRole("rowheader")).toHaveLength(6);
  });

  it("shows revised statuses with the v2 addendum and filters by status", () => {
    render(<RequirementMatrix docId="northwind-proposal" requirements={REQUIREMENTS} roles={ROLES} view="revised" statusFilter="gap" />);
    const remaining = REQUIREMENTS.filter((r) => (r.afterRevision?.status ?? r.status) === "gap");
    expect(remaining.length).toBeGreaterThan(0);
    const cells = screen.getAllByTestId(/^req-/);
    expect(cells).toHaveLength(remaining.length);
    cells.forEach((c) => expect(c).toHaveAttribute("data-status", "gap"));
  });
});

describe("friction filter", () => {
  it("returns everything with the default filter", () => {
    expect(filterFindings(FRICTION_FINDINGS, DEFAULT_FILTER)).toHaveLength(FRICTION_FINDINGS.length);
  });

  it("filters by category and minimum severity", () => {
    const out = filterFindings(FRICTION_FINDINGS, { categories: ["undefined_term", "missing_evidence"], minSeverity: 3, showResolved: true });
    expect(out.length).toBeGreaterThan(0);
    out.forEach((f) => {
      expect(["undefined_term", "missing_evidence"]).toContain(f.category);
      expect(f.severity).toBe(3);
    });
  });

  it("hides addressed findings when showResolved is off, using the provided predicate", () => {
    const open = filterFindings(FRICTION_FINDINGS, { ...DEFAULT_FILTER, showResolved: false });
    expect(open.every((f) => f.resolvedInVersion == null)).toBe(true);
    const dismissed = new Set([open[0]!.id]);
    const custom = filterFindings(FRICTION_FINDINGS, { ...DEFAULT_FILTER, showResolved: false }, (f) => f.resolvedInVersion != null || dismissed.has(f.id));
    expect(custom).toHaveLength(open.length - 1);
  });

  it("sums severity per section for the heat strip", () => {
    const scores = frictionBySection(
      [
        { ...FRICTION_FINDINGS[0]!, chunkId: "a", severity: 3 },
        { ...FRICTION_FINDINGS[0]!, chunkId: "b", severity: 2 },
      ],
      (id) => (id === "a" || id === "b" ? "sec_07" : undefined),
    );
    expect(scores.get("sec_07")).toBe(5);
  });
});
