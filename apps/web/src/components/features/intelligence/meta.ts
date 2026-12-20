import type { FrictionCategory, FrictionFinding, RequirementStatus, Severity, StakeholderRoleId } from "@/lib/sim/types";

/** Furrow AI tints — the same warm peach / rose / butter family as the landing's Furrow AI showcase. */
export type FurrowTint = "butter" | "peach" | "rose";

export const TINT_STYLE: Record<FurrowTint, { mark: string; markActive: string; dot: string; chip: string }> = {
  butter: { mark: "#DDE0E9", markActive: "#FFE08A", dot: "#E0A82E", chip: "bg-[#F1F2F7] text-[#7A4A06]" },
  peach: { mark: "#E2E4EC", markActive: "#FFC9A3", dot: "#E58A52", chip: "bg-lx-peach text-[#9A4316]" },
  rose: { mark: "#FDE0DA", markActive: "#F9BDB2", dot: "#D7261E", chip: "bg-lx-rose text-[#B0241C]" },
};

export const CATEGORY_META: Record<FrictionCategory, { label: string; short: string; tint: FurrowTint; blurb: string }> = {
  dense: { label: "Dense passage", short: "Dense", tint: "butter", blurb: "Long sentences or stacked clauses" },
  complex_table: { label: "Complex table", short: "Table", tint: "butter", blurb: "Pricing or data hard to compare" },
  undefined_term: { label: "Undefined term", short: "Term", tint: "peach", blurb: "Jargon or acronym never explained" },
  ambiguous: { label: "Ambiguous clause", short: "Ambiguous", tint: "peach", blurb: "Commitment open to interpretation" },
  missing_evidence: { label: "Missing evidence", short: "Evidence", tint: "rose", blurb: "Claim without supporting data" },
  conflict: { label: "Conflict", short: "Conflict", tint: "rose", blurb: "Statements that disagree" },
};

export const CATEGORY_ORDER: FrictionCategory[] = [
  "ambiguous",
  "missing_evidence",
  "conflict",
  "undefined_term",
  "dense",
  "complex_table",
];

export const SEVERITY_LABEL: Record<Severity, string> = { 3: "High", 2: "Medium", 1: "Low" };

export const STATUS_META: Record<RequirementStatus, { label: string; cell: string; text: string; symbol: string }> = {
  addressed: { label: "Addressed", cell: "bg-[#EAF4EC]", text: "text-[#1F6B3A]", symbol: "●" },
  partial: { label: "Partial", cell: "bg-[#F1F2F7]", text: "text-[#7A4A06]", symbol: "◐" },
  gap: { label: "Gap", cell: "bg-lx-rose", text: "text-[#B0241C]", symbol: "○" },
};

/** The six SRM Hospitals stakeholder columns, in buying-committee order. */
export const ROLE_ORDER: StakeholderRoleId[] = ["ceo", "cfo", "cto", "pm", "procurement", "ops"];

export const ROLE_LABEL: Record<StakeholderRoleId, string> = {
  ceo: "CEO",
  cfo: "CFO",
  cto: "CTO",
  pm: "Product",
  procurement: "Procurement",
  ops: "Operations",
};

// ------------------------------------------------------------------ friction filtering (pure)

export interface FrictionFilter {
  categories: FrictionCategory[]; // empty = all
  minSeverity: Severity | 0; // 0 = all
  showResolved: boolean;
}

export const DEFAULT_FILTER: FrictionFilter = { categories: [], minSeverity: 0, showResolved: true };

export function filterFindings(
  findings: FrictionFinding[],
  filter: FrictionFilter,
  isResolved: (f: FrictionFinding) => boolean = (f) => f.resolvedInVersion != null,
): FrictionFinding[] {
  return findings.filter(
    (f) =>
      (filter.categories.length === 0 || filter.categories.includes(f.category)) &&
      f.severity >= filter.minSeverity &&
      (filter.showResolved || !isResolved(f)),
  );
}

/** Sort: severity desc, then reading order (chunk id encodes page + position). */
export function sortFindings(findings: FrictionFinding[]): FrictionFinding[] {
  return [...findings].sort((a, b) => b.severity - a.severity || a.chunkId.localeCompare(b.chunkId));
}

/** Weighted friction per section: Σ severity of findings in that section's chunks. */
export function frictionBySection(
  findings: FrictionFinding[],
  sectionOfChunk: (chunkId: string) => string | undefined,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const f of findings) {
    const s = sectionOfChunk(f.chunkId);
    if (!s) continue;
    out.set(s, (out.get(s) ?? 0) + f.severity);
  }
  return out;
}
