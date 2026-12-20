/**
 * Stakeholder profiles, requirements (§5.2), gaps and conflicts (§5.4) for the SRM Hospitals proposal.
 * Requirement `status` is the analysis of the ORIGINAL source; `afterRevision` reflects brochure v2.
 */
import type { Conflict, Gap, Requirement, StakeholderProfile, StakeholderRoleId } from "../types";

export const ROLE_IDS: StakeholderRoleId[] = ["ceo", "cfo", "cto", "pm", "procurement", "ops"];

/** Reader-facing role labels. These strings are used in Page.role_tags and ShareResponse.roles. */
export const ROLE_LABEL: Record<StakeholderRoleId, string> = {
  ceo: "CEO",
  cfo: "CFO",
  cto: "CTO",
  pm: "Product Manager",
  procurement: "Procurement",
  ops: "Operations",
};

export function roleFromLabel(label: string | null | undefined): StakeholderRoleId | null {
  if (!label) return null;
  const hit = ROLE_IDS.find((r) => ROLE_LABEL[r].toLowerCase() === label.toLowerCase() || r === label.toLowerCase());
  return hit ?? null;
}

export const REQUIREMENTS: Requirement[] = [
  // CEO
  {
    id: "req_ceo_payback",
    role: "ceo",
    text: "Quantified payback period for the investment",
    status: "gap",
    evidence: [],
    rationale: "The source claims cost reduction (9.1) but gives no payback period or model.",
    afterRevision: { version: 2, status: "addressed", evidence: ["chk_ad_02"], note: "Payback model added from SRM Hospitals finance assumptions." },
  },
  {
    id: "req_ceo_impact",
    role: "ceo",
    text: "Business impact on customer experience",
    status: "addressed",
    evidence: ["chk_02_02", "chk_09_02", "chk_10_02"],
    rationale: "Current CSAT and response times, expected metrics and reference results are stated.",
  },
  {
    id: "req_ceo_risk",
    role: "ceo",
    text: "Delivery risk and time to value",
    status: "partial",
    evidence: ["chk_01_03", "chk_06_01"],
    rationale: "Timeline is given, but the executive summary (8 weeks) conflicts with the plan (10 weeks).",
    afterRevision: { version: 2, status: "addressed", evidence: ["chk_06_01", "chk_ad_04"], note: "Timeline conflict corrected; hypercare defined." },
  },
  // CFO
  {
    id: "req_cfo_total",
    role: "cfo",
    text: "Total Year-1 cost, including implementation",
    status: "addressed",
    evidence: ["chk_07_01", "chk_07_02", "chk_07_04"],
    rationale: "Licence, seats and implementation fee are all stated; total is derivable.",
  },
  {
    id: "req_cfo_usage",
    role: "cfo",
    text: "Definition of included usage and overage pricing",
    status: "gap",
    evidence: [],
    rationale: '"Standard usage" (7.3) is never defined and additional charges are "on request".',
    afterRevision: { version: 2, status: "addressed", evidence: ["chk_ad_01"], note: "Included conversations and per-conversation overage defined." },
  },
  {
    id: "req_cfo_schedule",
    role: "cfo",
    text: "Payment schedule",
    status: "partial",
    evidence: ["chk_07_04"],
    rationale: "Billing timing is in the rate card; overage billing cadence depends on the undefined usage terms.",
    afterRevision: { version: 2, status: "addressed", evidence: ["chk_07_04", "chk_ad_01"], note: "Overage billed quarterly in arrears." },
  },
  // CTO
  {
    id: "req_cto_sso",
    role: "cto",
    text: "Single sign-on and access control",
    status: "addressed",
    evidence: ["chk_05_01"],
    rationale: "SAML 2.0 SSO, RBAC and audit logging are stated.",
  },
  {
    id: "req_cto_residency",
    role: "cto",
    text: "Data residency (where SRM Hospitals data is stored and processed)",
    status: "gap",
    evidence: [],
    rationale: 'Section 5.2 says "secure cloud infrastructure" but names no region.',
    afterRevision: { version: 2, status: "addressed", evidence: ["chk_ad_03"], note: "India-only residency confirmed by the author." },
  },
  {
    id: "req_cto_integrations",
    role: "cto",
    text: "Integration approach for ticketing, OMS and tracking",
    status: "addressed",
    evidence: ["chk_04_01", "chk_04_02", "chk_04_03"],
    rationale: "Connectors, protocols and API authentication are described.",
  },
  // PM
  {
    id: "req_pm_adoption",
    role: "pm",
    text: "Adoption targets and success metrics after go-live",
    status: "gap",
    evidence: [],
    rationale: "No adoption or usage targets are set for agents or customers.",
  },
  {
    id: "req_pm_value",
    role: "pm",
    text: "Customer value and CSAT impact",
    status: "partial",
    evidence: ["chk_09_02", "chk_10_02"],
    rationale: "Reference CSAT uplift is stated; no target is committed for SRM Hospitals.",
  },
  {
    id: "req_pm_roadmap",
    role: "pm",
    text: "Channel and language roadmap",
    status: "addressed",
    evidence: ["chk_03_03"],
    rationale: "Launch channels, languages and the voice roadmap are listed.",
  },
  // Procurement
  {
    id: "req_proc_term",
    role: "procurement",
    text: "Contract term, renewal and termination",
    status: "addressed",
    evidence: ["chk_11_01", "chk_11_03"],
    rationale: "Term, notice period, cure period and data return are stated.",
  },
  {
    id: "req_proc_liability",
    role: "procurement",
    text: "Liability cap and exclusions in plain terms",
    status: "partial",
    evidence: ["chk_11_02"],
    rationale: "Cap is stated, but in one dense sentence with carve-outs.",
  },
  {
    id: "req_proc_lock",
    role: "procurement",
    text: "Price protection",
    status: "addressed",
    evidence: ["chk_11_01", "chk_11_04"],
    rationale: "Prices are fixed for the 24-month initial term.",
  },
  // Ops
  {
    id: "req_ops_timeline",
    role: "ops",
    text: "Implementation plan and SRM Hospitals effort",
    status: "addressed",
    evidence: ["chk_06_01", "chk_06_02"],
    rationale: "Phases and customer responsibilities are listed.",
  },
  {
    id: "req_ops_sla",
    role: "ops",
    text: "Support SLAs after go-live",
    status: "addressed",
    evidence: ["chk_08_01", "chk_08_02"],
    rationale: "Availability target and incident response times are stated.",
  },
  {
    id: "req_ops_change",
    role: "ops",
    text: "Agent training, hypercare and change management",
    status: "partial",
    evidence: ["chk_06_03", "chk_08_03"],
    rationale: 'Training is defined but go-live support lasts "an initial period".',
    afterRevision: { version: 2, status: "addressed", evidence: ["chk_06_03", "chk_ad_04"], note: "Hypercare defined as 4 weeks." },
  },
];

export const REQUIREMENTS_BY_ID: Record<string, Requirement> = Object.fromEntries(REQUIREMENTS.map((r) => [r.id, r]));

export const STAKEHOLDERS: StakeholderProfile[] = [
  {
    role: "ceo",
    label: ROLE_LABEL.ceo,
    person: { name: "Rohan Mehta", title: "Chief Executive Officer" },
    priorities: ["ROI", "Risk", "Customer experience"],
    requirements: [],
    responseStyle: "Concise, professional, outcome-oriented",
  },
  {
    role: "cfo",
    label: ROLE_LABEL.cfo,
    person: { name: "Priya Nair", title: "Chief Financial Officer" },
    priorities: ["Cost", "Cost certainty", "Payback"],
    requirements: [],
    responseStyle: "Precise about amounts, assumptions and timing",
  },
  {
    role: "cto",
    label: ROLE_LABEL.cto,
    person: { name: "Arjun Iyer", title: "Chief Technology Officer" },
    priorities: ["Security", "Integrations", "Technical feasibility"],
    requirements: [],
    responseStyle: "Precise, technical and implementation-focused",
  },
  {
    role: "pm",
    label: ROLE_LABEL.pm,
    person: { name: "Sara Thomas", title: "Head of Customer Product" },
    priorities: ["Customer value", "Adoption", "Roadmap fit"],
    requirements: [],
    responseStyle: "Conversational, customer- and roadmap-focused",
  },
  {
    role: "procurement",
    label: ROLE_LABEL.procurement,
    person: { name: "Vikram Shah", title: "Procurement Manager" },
    priorities: ["Pricing", "Contract terms", "Liability"],
    requirements: [],
    responseStyle: "Formal, explicit and careful about contractual wording",
  },
  {
    role: "ops",
    label: ROLE_LABEL.ops,
    person: { name: "Meera Pillai", title: "Head of Support Operations" },
    priorities: ["Implementation time", "Support", "Agent workload"],
    requirements: [],
    responseStyle: "Practical, step-by-step, operational",
  },
].map((p) => ({ ...p, requirements: REQUIREMENTS.filter((r) => r.role === p.role).map((r) => r.id) })) as StakeholderProfile[];

export const STAKEHOLDERS_BY_ROLE: Record<StakeholderRoleId, StakeholderProfile> = Object.fromEntries(
  STAKEHOLDERS.map((s) => [s.role, s]),
) as Record<StakeholderRoleId, StakeholderProfile>;

export const GAPS: Gap[] = [
  {
    id: "gap_payback",
    requirementId: "req_ceo_payback",
    title: "No quantified payback period",
    description: "The proposal claims up to 40% lower support cost but provides no model, baseline or payback period.",
    recommendation: "Add a payback model with explicit assumptions, or remove the percentage claim.",
    severity: 3,
    closedInVersion: 2,
  },
  {
    id: "gap_usage",
    requirementId: "req_cfo_usage",
    title: '"Standard usage" is undefined',
    description: "Included usage and overage prices are not stated, so Year-1 cost is not fully predictable.",
    recommendation: "Define the included allowance and the overage unit price.",
    severity: 3,
    closedInVersion: 2,
  },
  {
    id: "gap_residency",
    requirementId: "req_cto_residency",
    title: "Data residency unspecified",
    description: "The source does not say where SRM Hospitals data is stored or processed.",
    recommendation: "State storage and processing regions, including backups and embeddings.",
    severity: 3,
    closedInVersion: 2,
  },
  {
    id: "gap_adoption",
    requirementId: "req_pm_adoption",
    title: "No adoption targets",
    description: "There are no agent-adoption or customer-usage targets to judge success after go-live.",
    recommendation: "Agree 30/60/90-day adoption targets with SRM Hospitals' product team.",
    severity: 2,
  },
];

export const CONFLICTS: Conflict[] = [
  {
    id: "conf_timeline",
    kind: "source",
    title: "8 weeks vs 10 weeks to go-live",
    description: "The executive summary says the platform can be live within 8 weeks; the implementation plan spans 10 weeks.",
    chunkIds: ["chk_01_03", "chk_06_01"],
    roles: ["ceo", "ops"],
    resolution: "Author confirmed 10 weeks is authoritative (addendum A.4).",
    closedInVersion: 2,
  },
  {
    id: "conf_seats",
    kind: "stakeholder",
    title: "Phased seats vs full rollout",
    description: "The CFO asked whether seats can be phased in after the pilot; Operations wants all 60 agents licensed at go-live.",
    chunkIds: ["chk_07_01", "chk_06_01"],
    roles: ["cfo", "ops"],
  },
  {
    id: "conf_roi",
    kind: "stakeholder",
    title: "Cost reduction vs no headcount change",
    description: "The CEO reads the 40% cost-reduction claim as a saving target; the reference case kept headcount flat.",
    chunkIds: ["chk_09_01", "chk_10_02"],
    roles: ["ceo", "cfo", "ops"],
    resolution: "v2 payback model assumes avoided hires only, no headcount reduction.",
    closedInVersion: 2,
  },
];
