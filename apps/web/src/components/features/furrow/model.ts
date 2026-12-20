/**
 * One shape for the Furrow AI Analysis screen, built from either use case:
 * SRM Hospitals (seed FRICTION_FINDINGS + REQUIREMENTS) or ZenoHosp (zenohosp/analysis.ts).
 */
import { BROCHURE_ID, DOC_ID } from "@/lib/sim/constants";
import { CHUNKS_BY_ID, FRICTION_FINDINGS, REQUIREMENTS, SOURCE_CHUNKS, SOURCE_DOCUMENT, STAKEHOLDERS } from "@/lib/sim/seed";
import type { FindingStatus, RequirementStatus, Severity, SourceChunk, StakeholderRoleId } from "@/lib/sim/types";
import { ZH_FINDINGS, ZH_REQUIREMENTS } from "@/lib/sim/zenohosp/analysis";
import { ZH_DOC_ID, ZH_ROLES, type ZhRoleId } from "@/lib/sim/zenohosp/constants";
import { ZH_CHUNKS, ZH_CHUNKS_BY_ID, ZH_SOURCE_DOCUMENT } from "@/lib/sim/zenohosp/source";

export type FurrowCategory =
  | "conflict"
  | "missing_evidence"
  | "gap"
  | "undefined_term"
  | "ambiguous"
  | "dense"
  | "complex_table"
  | "quality";

/** Chip order + labels (matches the reference: Conflicts · Missing evidence · Undefined terms · …). */
export const FURROW_CATEGORIES: { id: FurrowCategory; label: string; short: string }[] = [
  { id: "conflict", label: "Conflicts", short: "Conflicts" },
  { id: "missing_evidence", label: "Missing evidence", short: "Evidence" },
  { id: "gap", label: "Stakeholder gaps", short: "Gaps" },
  { id: "undefined_term", label: "Undefined terms", short: "Terms" },
  { id: "ambiguous", label: "Ambiguous", short: "Ambiguous" },
  { id: "dense", label: "Dense content", short: "Dense" },
  { id: "complex_table", label: "Complex tables", short: "Tables" },
  { id: "quality", label: "Typos & quality", short: "Typos" },
];
export const CATEGORY_LABEL = Object.fromEntries(FURROW_CATEGORIES.map((c) => [c.id, c.label])) as Record<FurrowCategory, string>;

/** Singular label for a finding card ("Conflicting statements" reads better on one card). */
export const CATEGORY_SINGULAR: Record<FurrowCategory, string> = {
  conflict: "Conflict",
  missing_evidence: "Missing evidence",
  gap: "Stakeholder gap",
  undefined_term: "Undefined term",
  ambiguous: "Ambiguous",
  dense: "Dense content",
  complex_table: "Complex table",
  quality: "Typo",
};

export interface FurrowRole {
  /** RoleChip key (landing role id: "dev" exists there with its own icon). */
  tint: StakeholderRoleId;
  label: string;
}

export interface FurrowFinding {
  id: string;
  chunkId: string;
  category: FurrowCategory;
  severity: Severity;
  title: string;
  excerpt: string;
  explanation: string;
  treatment: string;
  suggestedRewrite?: string;
  roles: FurrowRole[];
  page: number;
  section: string;
  /** Brochure version that fixed it (SRM Hospitals seed), if any. */
  fixedInVersion?: number;
}

export interface ReadinessRow {
  role: string;
  addressed: number;
  partial: number;
  gap: number;
}

export interface FurrowDataset {
  docId: string;
  docLabel: string;
  pageCount: number;
  findings: FurrowFinding[];
  chunks: SourceChunk[];
  chunkById: Record<string, SourceChunk>;
  readiness: ReadinessRow[];
  /** "Fixed in v2" for SRM Hospitals; "Rewrites ready" for a brochure not generated yet. */
  doneKpi: "fixed" | "rewrites";
  /** Link to the editor for a finding (SRM Hospitals only — ZenoHosp brochures are not generated yet). */
  studioHref?: (findingId: string) => string;
}

// ------------------------------------------------------------------ builders

const ZH_ROLE_TINT: Record<ZhRoleId, StakeholderRoleId> = { ceo: "ceo", pm: "pm", dev: "dev" as StakeholderRoleId, general: "ops" };
const zhRole = (id: ZhRoleId): FurrowRole => ({ tint: ZH_ROLE_TINT[id], label: ZH_ROLES.find((r) => r.id === id)!.label });

const NW_ROLE_LABEL = Object.fromEntries(STAKEHOLDERS.map((s) => [s.role, s.label])) as Record<StakeholderRoleId, string>;

function readinessOf<T extends { status: RequirementStatus }>(rows: { role: string; items: T[] }[]): ReadinessRow[] {
  return rows.map(({ role, items }) => ({
    role,
    addressed: items.filter((r) => r.status === "addressed").length,
    partial: items.filter((r) => r.status === "partial").length,
    gap: items.filter((r) => r.status === "gap").length,
  }));
}

/** Reading order: chunk position, then excerpt position. */
function inReadingOrder(findings: FurrowFinding[], chunks: SourceChunk[]): FurrowFinding[] {
  const order = new Map(chunks.map((c, i) => [c.id, i]));
  return [...findings].sort((a, b) => (order.get(a.chunkId) ?? 0) - (order.get(b.chunkId) ?? 0));
}

let zhCache: FurrowDataset | null = null;
let nwCache: FurrowDataset | null = null;

export function zenoHospDataset(): FurrowDataset {
  if (zhCache) return zhCache;
  const findings = ZH_FINDINGS.map((f): FurrowFinding => {
    const c = ZH_CHUNKS_BY_ID[f.chunkId]!;
    return { ...f, roles: f.roles.map(zhRole), page: c.page, section: c.section };
  });
  zhCache = {
    docId: ZH_DOC_ID,
    docLabel: "ZenoHosp · Product brochure",
    pageCount: ZH_SOURCE_DOCUMENT.pageCount,
    findings: inReadingOrder(findings, ZH_CHUNKS),
    chunks: ZH_CHUNKS,
    chunkById: ZH_CHUNKS_BY_ID,
    readiness: readinessOf(ZH_ROLES.filter((r) => r.id !== "general").map((r) => ({ role: r.label, items: ZH_REQUIREMENTS.filter((q) => q.role === r.id) }))),
    doneKpi: "rewrites",
  };
  return zhCache;
}

export function northwindDataset(): FurrowDataset {
  if (nwCache) return nwCache;
  const findings = FRICTION_FINDINGS.map((f): FurrowFinding => {
    const c = CHUNKS_BY_ID[f.chunkId]!;
    return {
      id: f.id,
      chunkId: f.chunkId,
      category: f.category,
      severity: f.severity,
      title: f.title,
      excerpt: f.excerpt,
      explanation: f.explanation,
      treatment: f.treatment,
      suggestedRewrite: f.suggestedRewrite,
      roles: f.roles.map((r) => ({ tint: r, label: NW_ROLE_LABEL[r] ?? r })),
      page: c.page,
      section: c.section,
      fixedInVersion: f.resolvedInVersion,
    };
  });
  nwCache = {
    docId: DOC_ID,
    docLabel: "SRM Hospitals × ZenoHosp · Proposal",
    pageCount: SOURCE_DOCUMENT.pageCount,
    findings: inReadingOrder(findings, SOURCE_CHUNKS),
    chunks: SOURCE_CHUNKS,
    chunkById: CHUNKS_BY_ID,
    readiness: readinessOf(STAKEHOLDERS.map((s) => ({ role: s.label, items: REQUIREMENTS.filter((q) => q.role === s.role) }))),
    doneKpi: "fixed",
    studioHref: (id) => `/app/brochures/${encodeURIComponent(BROCHURE_ID)}/studio?finding=${encodeURIComponent(id)}`,
  };
  return nwCache;
}

export function datasetFor(docId: string): FurrowDataset | null {
  if (docId === ZH_DOC_ID) return zenoHospDataset();
  if (docId === DOC_ID) return northwindDataset();
  return null;
}

// ------------------------------------------------------------------ pure summaries (tested)

/** "Addressed" for the KPI row: an author decision, or fixed in a published version. */
export function isAddressed(f: FurrowFinding, status: FindingStatus): boolean {
  return status !== "open" || f.fixedInVersion != null;
}

/** Highest severity first, then reading order (stable). */
export function byPriority(findings: FurrowFinding[]): FurrowFinding[] {
  return findings.map((f, i) => [f, i] as const).sort((a, b) => b[0].severity - a[0].severity || a[1] - b[1]).map(([f]) => f);
}

export function countByCategory(findings: FurrowFinding[]): { id: FurrowCategory; label: string; count: number }[] {
  return FURROW_CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: findings.filter((f) => f.category === c.id).length })).filter((c) => c.count > 0);
}

export function countBySeverity(findings: FurrowFinding[]): { severity: Severity; label: string; count: number }[] {
  return ([3, 2, 1] as const).map((s) => ({ severity: s, label: s === 3 ? "High" : s === 2 ? "Medium" : "Low", count: findings.filter((f) => f.severity === s).length }));
}

/** Σ severity per source page, pages 1..pageCount. */
export function frictionByPage(findings: FurrowFinding[], pageCount: number): { page: number; score: number; count: number }[] {
  return Array.from({ length: pageCount }, (_, i) => {
    const on = findings.filter((f) => f.page === i + 1);
    return { page: i + 1, score: on.reduce((n, f) => n + f.severity, 0), count: on.length };
  });
}
