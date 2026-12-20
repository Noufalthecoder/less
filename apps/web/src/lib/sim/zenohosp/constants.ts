/**
 * Use case 2 — ZenoHosp product brochure → one brochure per stakeholder (CEO, PM, Developer).
 *
 * Flow: upload `zenohosp-brochure.pdf` → Furrow AI agent run → Furrow AI Analysis → Generate brochure
 * (pick stakeholders + keywords) → generation screen → ZenoHosp folder → preview → edit → publish.
 *
 * Every id, route and label for the ZenoHosp flow lives here. Source text: ./source.ts.
 */

export const ZH_DOC_ID = "zenohosp-brochure";
export const ZH_FILENAME = "zenohosp-brochure.pdf";
export const ZH_FOLDER_ID = "zenohosp";
export const ZH_COMPANY = "ZenoHosp";
/** Clients are usually hospitals. Trimmed, single-spaced, at most 80 characters. */
export const cleanClient = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 80);
/** How generated brochures are stored and shown: `<product>_<client>`, e.g. "ZenoHosp_Meridian Multispeciality Hospital". */
export const zhBrochureName = (client?: string) => (client && cleanClient(client) ? `${ZH_COMPANY}_${cleanClient(client)}` : ZH_COMPANY);
export const ZH_TITLE = "ZenoHosp — The Operating System for Hospitals";
export const ZH_PAGE_COUNT = 17;
export const ZH_SIZE_BYTES = 16_180_418;
export const ZH_AUTHOR = { name: "Karthikeyan M", title: "Product", initials: "KM" } as const;

/** "general": the common brochure for anyone who is not one of the three named stakeholders. */
export type ZhRoleId = "ceo" | "pm" | "dev" | "general";

export interface ZhRole {
  id: ZhRoleId;
  /** Reader-facing label; also used in Page.role_tags. */
  label: string;
  /** One line: what this reader decides on. */
  lens: string;
  brochureId: string;
  shareToken: string;
  /** Suggested keywords shown in the Generate dialog (preselected). */
  keywords: string[];
}

export const ZH_ROLES: ZhRole[] = [
  {
    id: "ceo",
    label: "CEO",
    lens: "Business case: revenue leakage, visibility, control at scale",
    brochureId: "zenohosp-ceo",
    shareToken: "zenohosp-ceo",
    keywords: ["One OS", "Revenue leakage", "Real-time visibility", "GST compliance"],
  },
  {
    id: "pm",
    label: "Product Manager",
    lens: "Modules, workflows and how departments hand off to each other",
    brochureId: "zenohosp-pm",
    shareToken: "zenohosp-pm",
    keywords: ["Patient journey", "OT to billing", "Module map", "Zero re-entry"],
  },
  {
    id: "dev",
    label: "Developer",
    lens: "Architecture: subdomains, single login, data flow between modules",
    brochureId: "zenohosp-dev",
    shareToken: "zenohosp-dev",
    keywords: ["Single sign-on", "Module subdomains", "Event flow", "Inventory routing"],
  },
  {
    id: "general",
    label: "General",
    lens: "Everyone else: what ZenoHosp is, what it covers and how a patient moves through it",
    brochureId: "zenohosp-general",
    shareToken: "zenohosp-general",
    keywords: ["One OS", "Module map", "Patient journey"],
  },
];

/** Common link: the reader picks who they are; "Other" opens the general brochure. */
export const ZH_COMMON_TOKEN = "zenohosp";

export const ZH_ROLE_BY_ID: Record<ZhRoleId, ZhRole> = Object.fromEntries(ZH_ROLES.map((r) => [r.id, r])) as Record<ZhRoleId, ZhRole>;
export const ZH_BROCHURE_IDS = ZH_ROLES.map((r) => r.brochureId);
export const isZhBrochure = (brochureId: string) => ZH_BROCHURE_IDS.includes(brochureId);
export const zhRoleForBrochure = (brochureId: string) => ZH_ROLES.find((r) => r.brochureId === brochureId);

/** True for the sample file, also when renamed by the OS (e.g. "zenohosp-brochure (1).pdf", "ZenoHosp — Brochure.pdf"). */
export function isZenoHospFile(filename: string): boolean {
  const n = filename.toLowerCase().replace(/[^a-z0-9]/g, "");
  return n.includes("zenohosp") && n.includes("brochure") && /\.pdf$/i.test(filename.trim());
}

// ------------------------------------------------------------------ routes

export const ZH_ROUTES = {
  document: `/app/documents/${ZH_DOC_ID}`,
  furrow: `/app/documents/${ZH_DOC_ID}/furrow`,
  /** Generation screen; query: ?doc=<docId>&roles=ceo,pm,dev&kw=<comma list> */
  generating: "/app/brochures/generating",
  folder: `/app/brochures/folder/${ZH_FOLDER_ID}`,
  brochure: (brochureId: string) => `/app/brochures/${brochureId}`,
} as const;

/** Furrow AI agent run on upload — label + duration (ms). Total ≈ 8 s. */
export const ZH_AGENT_STEPS: { id: string; label: string; detail: string; ms: number }[] = [
  { id: "parse", label: "Reading the PDF", detail: "17 pages · text, headings, feature lists", ms: 1400 },
  { id: "structure", label: "Mapping structure", detail: "9 modules · 60 features · 1 worked workflow", ms: 1300 },
  { id: "stakeholders", label: "Detecting stakeholders", detail: "CEO · Product Manager · Developer", ms: 1200 },
  { id: "furrow", label: "Running Furrow AI friction detector", detail: "Checking claims, terms, consistency, density", ms: 2200 },
  { id: "score", label: "Scoring and linking evidence", detail: "Every finding linked to its page", ms: 1100 },
];

/** Generation screen length (ms) — the user asked for ~10 s. */
export const ZH_GENERATION_MS = 10_000;
