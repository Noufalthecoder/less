/**
 * Single source of truth for every number, amount, id and date in the simulation.
 * Seed files must reference these (a test fails if a seed file hard-codes "₹<digits>").
 */

// ------------------------------------------------------------------ ids

export const WORKSPACE_ID = "ws_lumen";
/** Source document id — route: /app/documents/[docId]. */
export const DOC_ID = "northwind-proposal";
/** Brochure id — route: /app/brochures/[brochureId]/… */
export const BROCHURE_ID = "northwind-proposal";
/** Public share token — route: /b/[token]. */
export const SHARE_TOKEN = "northwind";
export const SHARE_PATH = `/b/${SHARE_TOKEN}`;

// ------------------------------------------------------------------ parties (fictional)

export const SELLER = "ZenoHosp";
export const BUYER = "Meridian Multispeciality Hospital";
export const PROPOSAL_TITLE = `${BUYER} × ${SELLER} — AI Customer Support Automation Proposal`;
export const PROPOSAL_SHORT_TITLE = "AI Customer Support Automation Proposal";
export const AUTHOR = { name: "Kavya Menon", title: "Solutions Lead", initials: "KM" } as const;

// ------------------------------------------------------------------ money (INR, excl. GST)

export const MONEY = {
  platformLicencePerYear: 450_000,
  implementationOneTime: 120_000,
  seatPerAgentPerMonth: 1_200,
  agentSeats: 60,
  /** v2 clarification: AI-handled conversations included per month ("standard usage"). */
  includedConversationsPerMonth: 25_000,
  overagePerConversation: 4,
  gstRate: 0.18,
  /** Meridian baseline used by the v2 payback model (author-supplied assumptions). */
  loadedCostPerAgentPerYear: 480_000,
  avoidedHires: 8,
} as const;

export const SEATS_PER_YEAR = MONEY.seatPerAgentPerMonth * MONEY.agentSeats * 12; // 8,64,000
export const YEAR1_TOTAL = MONEY.platformLicencePerYear + MONEY.implementationOneTime + SEATS_PER_YEAR; // 14,34,000
export const RECURRING_PER_YEAR = MONEY.platformLicencePerYear + SEATS_PER_YEAR; // 13,14,000
export const ANNUAL_SAVINGS_V2 = MONEY.loadedCostPerAgentPerYear * MONEY.avoidedHires; // 38,40,000
/** Months to recover Year-1 cost from the v2 savings model, 1 decimal. */
export const PAYBACK_MONTHS = Math.round((YEAR1_TOTAL / (ANNUAL_SAVINGS_V2 / 12)) * 10) / 10; // 4.5

// ------------------------------------------------------------------ operations

export const OPS = {
  supportAgents: MONEY.agentSeats,
  ticketsPerMonth: 38_000,
  tier1Share: 0.6,
  /** Seller's claimed tier-1 deflection (v1 claim; evidence weak). */
  claimedDeflection: 0.35,
  /** v1 headline ROI claim — intentionally weakly evidenced. */
  claimedCostReduction: 0.4,
  implementationWeeks: 10,
  /** Exec summary (v1 source) says 8 weeks — intentional conflict with the 10-week plan. */
  execSummaryWeeks: 8,
  uptime: "99.9%",
  p1ResponseHours: 1,
  p2ResponseHours: 4,
  hypercareWeeks: 4,
  referenceCsatBefore: 3.9,
  referenceCsatAfter: 4.4,
  referenceDeflection: 0.31,
  languages: ["English", "Hindi", "Tamil", "Malayalam"],
} as const;

// ------------------------------------------------------------------ dates

export const DATES = {
  today: "2026-12-19",
  documentUploaded: "2026-11-24T10:12:00+05:30",
  documentAnalysed: "2026-11-24T10:14:30+05:30",
  v1Generated: "2026-11-24T11:02:00+05:30",
  v1Published: "2026-11-26T09:30:00+05:30",
  v1ReadFrom: "2026-11-26",
  v1ReadTo: "2026-12-05",
  addendumAdded: "2026-12-08T16:20:00+05:30",
  v2Generated: "2026-12-08T17:05:00+05:30",
  v2Published: "2026-12-09T10:00:00+05:30",
  v2ReadFrom: "2026-12-09",
  v2ReadTo: "2026-12-18",
  quoteValidUntil: "2027-01-31",
  linkExpires: "2027-01-31T23:59:00+05:30",
  kickoff: "2027-01-11",
  goLive: "2027-03-22",
} as const;

// ------------------------------------------------------------------ formatting

const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹4,50,000 (Indian digit grouping). */
export function inr(n: number): string {
  return `₹${inrFmt.format(n)}`;
}

/** ₹14.3 L / ₹1.2 Cr — compact Indian notation for tiles. */
export function inrCompact(n: number): string {
  if (n >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(2).replace(/\.?0+$/, "")} Cr`;
  if (n >= 1_00_000) return `₹${(n / 1_00_000).toFixed(2).replace(/\.?0+$/, "")} L`;
  return inr(n);
}

export function pct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits)}%`;
}

export function num(n: number): string {
  return inrFmt.format(n);
}

/** "26 Nov 2026" */
export function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

/** "26 Nov, 09:30" */
export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });
}

/** "4m 05s" */
export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}
