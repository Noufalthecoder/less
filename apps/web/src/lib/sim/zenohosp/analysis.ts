/**
 * Furrow AI analysis of zenohosp-brochure.pdf (use case 2).
 *
 * Every finding quotes the real PDF text: `excerpt` is a substring of the chunk in ./source.ts
 * (enforced by analysis.test.ts). Nothing is published yet, so every finding starts open; the
 * author's decisions live in the store (`setFindingStatus`), keyed by these ids.
 *
 * A *gap* is a requirement the source does not address. It is anchored to the passage where a
 * reader would expect the answer, and is never presented as a falsehood.
 */
import type { RequirementStatus, Severity } from "../types";
import type { ZhRoleId } from "./constants";

export type ZhFindingCategory =
  | "conflict"
  | "missing_evidence"
  | "gap"
  | "undefined_term"
  | "ambiguous"
  | "dense"
  | "quality";

export interface ZhFinding {
  id: string;
  chunkId: string;
  category: ZhFindingCategory;
  severity: Severity;
  title: string;
  /** Exact span of the chunk text that triggered the finding. */
  excerpt: string;
  /** Why readers may stall. */
  explanation: string;
  /** Recommended treatment. */
  treatment: string;
  /** Only where the source itself contains the fix; gaps never get invented wording. */
  suggestedRewrite?: string;
  roles: ZhRoleId[];
}

export const ZH_FINDINGS: ZhFinding[] = [
  {
    id: "zh_fr_module_count",
    chunkId: "zh_01_01",
    category: "conflict",
    severity: 3,
    title: "Cover says eight modules; the brochure lists nine",
    excerpt: "Eight modules. One identity.",
    explanation:
      "The cover promises “Eight modules” and “8 Integrated Modules”, but the module map lists nine subdomains (HMS, Inventory, Lab, Assets, People, Pharmacy, OT, Finance, Directory), and the cover diagram adds “Maintanence” and “User & Apps”. The first number a buyer reads does not match the product.",
    treatment: "Pick one count and use it everywhere: cover headline, stat strip and module map. Name the modules on the cover.",
    suggestedRewrite:
      "ZenoHosp — The Operating System for Hospitals. The hospital, finally on one OS. ZenoHosp is the operating system your hospital has been waiting for. Nine modules. One identity. Every workflow connected, from patient registration to GST filing.",
    roles: ["ceo", "pm", "dev"],
  },
  {
    id: "zh_fr_infinite_scale",
    chunkId: "zh_01_02",
    category: "missing_evidence",
    severity: 2,
    title: "“∞ Scalability” is not a measurable claim",
    excerpt: "∞ Scalability",
    explanation:
      "The stat strip puts an infinity sign next to real counts (8, 1, 0). Technical and executive readers discount the whole strip when one figure cannot be true.",
    treatment: "Replace with something the team can stand behind, such as the largest hospital or bed count running today, or drop the tile.",
    roles: ["ceo", "dev"],
  },
  {
    id: "zh_fr_clients",
    chunkId: "zh_02_05",
    category: "missing_evidence",
    severity: 3,
    title: "“+70” clients without a unit or context",
    excerpt: "Our Clients: +70",
    explanation:
      "Readers cannot tell whether +70 means hospitals, clinics, departments or users, or since when. It is the brochure's only proof point, and it cannot be checked.",
    treatment: "State what is counted and add two or three named, verifiable references. Ask the author; Furrow AI will not invent the figure.",
    roles: ["ceo"],
  },
  {
    id: "zh_fr_terms",
    chunkId: "zh_04_02",
    category: "undefined_term",
    severity: 2,
    title: "Hospital and tax acronyms are never explained",
    excerpt: "Expiry Management (FEFO)",
    explanation:
      "UHID, FEFO, GRN, AMC, GSTR-2B and Schedule H appear in the module map without a definition. Hospital staff know them; investors, product managers and developers new to Indian hospitals do not.",
    treatment: "Define each acronym on first use, or add a short glossary to the CEO and Developer brochures.",
    suggestedRewrite:
      "Vendor Management; Purchase Orders; GRN (Goods Received Note) & Quality Check; Purchase Bill 3-way Match; Multi-Store Stock; Stock Overview & Log; Expiry Management (FEFO — first expiry, first out); Consumption Analytics.",
    roles: ["ceo", "pm", "dev"],
  },
  {
    id: "zh_fr_module_map",
    chunkId: "zh_05_06",
    category: "dense",
    severity: 2,
    title: "60 features on a two-page module map",
    excerpt: "Chart of Accounts (COA); Auto Journal Entries; GSTR-1 — Outward Supplies",
    explanation:
      "Pages 4–5 list 60 features across nine modules as unbroken lists. No reader needs all of them; each one has to search for the three or four that matter to them.",
    treatment: "Lead with one outcome per module, then let each stakeholder brochure keep only its features (finance for the CEO, workflows for the PM, subdomains for the Developer).",
    roles: ["ceo", "pm"],
  },
  {
    id: "zh_fr_security",
    chunkId: "zh_05_07",
    category: "gap",
    severity: 3,
    title: "No hosting, security or integration details",
    excerpt: "Centralized Login.",
    explanation:
      "The brochure describes one login across modules but says nothing about hosting, data security, patient-data residency, APIs or migration. Tally is mentioned only as part of the problem. The source is silent here — a gap, not a false claim.",
    treatment: "Ask the author for hosting, security and integration facts before the Developer brochure is released.",
    roles: ["dev"],
  },
  {
    id: "zh_fr_domain",
    chunkId: "zh_07_03",
    category: "conflict",
    severity: 2,
    title: "Two different addresses for the Assets module",
    excerpt: "Mark it as Asset — it flows into asset.zenohosp.com.",
    explanation: "The module map lists assets.zenohosp.com (p. 5), while pages 7 and 8 say asset.zenohosp.com. A developer following the brochure may land on the wrong address.",
    treatment: "Confirm the live subdomain and use it on every page.",
    suggestedRewrite:
      "Tag a product once. Mark it as Pharmacy — it appears in pharmacy.zenohosp.com. Mark it as Asset — it flows into assets.zenohosp.com. No manual sync. No duplication.",
    roles: ["dev"],
  },
  {
    id: "zh_fr_zero_delay",
    chunkId: "zh_10_03",
    category: "ambiguous",
    severity: 1,
    title: "Absolute claim: “Zero delay”",
    excerpt: "Zero delay. Zero manual entry.",
    explanation: "“Zero delay” is easy to disprove in a demo, and readers start doubting nearby claims that are true, such as the automatic billing handoff.",
    treatment: "Describe what actually happens, without the absolute.",
    suggestedRewrite:
      "The moment a case is completed, procedure charges are calculated and the invoice is submitted directly to billing, with no manual re-entry.",
    roles: ["pm"],
  },
  {
    id: "zh_fr_typos",
    chunkId: "zh_14_02",
    category: "quality",
    severity: 1,
    title: "Typos in headings and the dispensing diagram",
    excerpt: "Doctor Consulation → OPD/IPD Prescription in HMS SOftware",
    explanation: "“Consulation”, “SOftware” and “Dispensin” (p. 14), “MANAGEMEN” (p. 9) and “Maintanence” (p. 1) make a product for hospitals look unfinished.",
    treatment: "Correct the spelling in every generated brochure; the source PDF is left untouched.",
    suggestedRewrite: "Doctor Consultation → OPD/IPD Prescription in HMS Software → Pharmacy Module → POS / Dispense OPD/IPD Ward. IPD & Ward Dispensing.",
    roles: ["ceo", "pm", "dev"],
  },
  {
    id: "zh_fr_payroll",
    chunkId: "zh_16_02",
    category: "missing_evidence",
    severity: 2,
    title: "Statutory compliance asserted without evidence",
    excerpt: "Fully compliant with Indian statutory requirements including PF, ESI, and PT.",
    explanation: "“Fully compliant” is a strong claim for a finance buyer, with no certification, audit or customer reference to support it.",
    treatment: "Add how compliance is maintained (rule updates, filings generated) or soften to what the module does.",
    roles: ["ceo"],
  },
  {
    id: "zh_fr_pricing",
    chunkId: "zh_17_01",
    category: "gap",
    severity: 3,
    title: "No pricing, ROI or payback",
    excerpt: "Request a live demo.",
    explanation:
      "The brochure argues that money leaks today but never says what ZenoHosp costs or how soon it pays back. A CEO has to book a demo to learn whether it is worth a demo. The source is silent — a gap, not a false claim.",
    treatment: "Ask the author for a pricing model or a payback example; until then the CEO brochure says pricing is shared on request.",
    roles: ["ceo"],
  },
];

export const ZH_FINDINGS_BY_ID: Record<string, ZhFinding> = Object.fromEntries(ZH_FINDINGS.map((f) => [f.id, f]));

// ------------------------------------------------------------------ stakeholder readiness

export interface ZhRequirement {
  id: string;
  role: ZhRoleId;
  text: string;
  status: RequirementStatus;
  /** Chunks that establish (or partially establish) the requirement. Empty for gaps. */
  evidence: string[];
  rationale: string;
}

export const ZH_REQUIREMENTS: ZhRequirement[] = [
  // CEO
  { id: "zr_ceo_problem", role: "ceo", text: "The problem it solves, in business terms", status: "addressed", evidence: ["zh_02_01", "zh_03_01"], rationale: "Disconnected systems → delays and revenue leakage." },
  { id: "zr_ceo_visibility", role: "ceo", text: "Real-time view of revenue and costs", status: "addressed", evidence: ["zh_12_01", "zh_11_01"], rationale: "Finance dashboard and surgery-level profit visibility." },
  { id: "zr_ceo_proof", role: "ceo", text: "Proof: customers and outcomes", status: "partial", evidence: ["zh_02_05"], rationale: "“+70” clients, with no unit, names or outcomes." },
  { id: "zr_ceo_pricing", role: "ceo", text: "Pricing, ROI and payback", status: "gap", evidence: [], rationale: "Not stated anywhere in the brochure." },
  // Product Manager
  { id: "zr_pm_scope", role: "pm", text: "Module scope and features", status: "addressed", evidence: ["zh_04_01", "zh_05_04"], rationale: "Full feature lists per module." },
  { id: "zr_pm_flow", role: "pm", text: "Cross-department workflow", status: "addressed", evidence: ["zh_11_01", "zh_10_03"], rationale: "Worked OT → inventory → billing example." },
  { id: "zr_pm_consistency", role: "pm", text: "One consistent module list", status: "partial", evidence: ["zh_01_01", "zh_05_07"], rationale: "Cover says eight; the map lists nine." },
  { id: "zr_pm_rollout", role: "pm", text: "Implementation timeline and rollout", status: "gap", evidence: [], rationale: "No onboarding plan, phases or timeline." },
  // Developer
  { id: "zr_dev_flow", role: "dev", text: "How data moves between modules", status: "addressed", evidence: ["zh_07_03", "zh_09_02"], rationale: "Product routing and HMS → lab / radiology queues." },
  { id: "zr_dev_identity", role: "dev", text: "Identity and login model", status: "partial", evidence: ["zh_05_07"], rationale: "Centralized login, but no protocol or roles model." },
  { id: "zr_dev_security", role: "dev", text: "Hosting, security and data residency", status: "gap", evidence: [], rationale: "Not stated." },
  { id: "zr_dev_integrations", role: "dev", text: "APIs, external integrations and migration", status: "gap", evidence: [], rationale: "Tally appears only as part of the problem." },
];

