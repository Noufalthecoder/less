/** Collective intelligence (§10), rewrite proposals (§6.5/§8.3), publish settings, activity, workspace, connectors. */
import {
  AUTHOR,
  BROCHURE_ID,
  BUYER,
  DATES,
  DOC_ID,
  MONEY,
  OPS,
  SELLER,
  SHARE_PATH,
  SHARE_TOKEN,
  WORKSPACE_ID,
  inr,
  num,
} from "../constants";
import type {
  ActivityEvent,
  CollectiveInsight,
  ConnectorInfo,
  PublishSettings,
  RewriteProposal,
  Workspace,
} from "../types";
import { BROCHURE_V1 } from "./brochure";
import { FRICTION_FINDINGS } from "./friction";
import { REQUIREMENTS, ROLE_IDS, ROLE_LABEL } from "./stakeholders";

const V1_LINKED_CHUNKS = new Set(BROCHURE_V1.pages.flatMap((p) => p.blocks.flatMap((b) => b.source_chunk_ids))).size;
const HIGH_FINDINGS = FRICTION_FINDINGS.filter((f) => f.severity === 3).length;
const GAP_COUNT = REQUIREMENTS.filter((r) => r.status === "gap").length;

// ------------------------------------------------------------------ collective insight (from v1 reading)

export const COLLECTIVE_INSIGHT: CollectiveInsight = {
  brochureId: BROCHURE_ID,
  version: 1,
  demo: true,
  sharedPriorities: [
    { theme: "Cost certainty", roles: ["ceo", "cfo", "procurement"], evidence: ["chk_07_01", "chk_07_03"] },
    { theme: "Credible return on investment", roles: ["ceo", "cfo"], evidence: ["chk_09_01"] },
    { theme: "Low-risk rollout", roles: ["ceo", "ops", "cto"], evidence: ["chk_06_01", "chk_06_04"] },
    { theme: "Data protection", roles: ["cto", "procurement"], evidence: ["chk_05_02", "chk_11_02"] },
  ],
  conflicts: ["conf_timeline", "conf_seats", "conf_roi"],
  unmetRequirements: ["req_ceo_payback", "req_cfo_usage", "req_cto_residency", "req_pm_adoption", "req_ops_change"],
  stakeholderRows: [
    { role: "ceo", priority: "ROI and risk", concern: "No quantified payback period", requirementId: "req_ceo_payback" },
    { role: "cfo", priority: "Cost certainty", concern: '"Standard usage" and overage price undefined', requirementId: "req_cfo_usage" },
    { role: "cto", priority: "Security and integration", concern: "Data residency not specified", requirementId: "req_cto_residency" },
    { role: "pm", priority: "Adoption and customer value", concern: "No adoption targets", requirementId: "req_pm_adoption" },
    { role: "procurement", priority: "Contract terms", concern: "Overage charges agreed 'in good faith'", requirementId: "req_cfo_usage" },
    { role: "ops", priority: "Implementation and support", concern: "Go-live support has no duration", requirementId: "req_ops_change" },
  ],
  recommendedActions: [
    {
      id: "act_usage",
      title: "Define included usage and overage price",
      detail: "Four v1 questions from three stakeholders touched usage pricing. Add the monthly allowance and per-conversation overage next to the licence.",
      basis: "missing_information",
      roles: ["cfo", "procurement", "ceo"],
      requirementIds: ["req_cfo_usage", "req_cfo_schedule"],
      findingIds: ["fr_usage_undefined", "fr_ratecard_table"],
      questionIds: ["q_v1_05", "q_v1_06", "q_v1_21", "q_v1_04"],
      doneInVersion: 2,
    },
    {
      id: "act_payback",
      title: "Add a payback model with stated assumptions",
      detail: "The 40% claim has no baseline and the reference case kept headcount flat. Replace it with a model SRM Hospitals finance can check.",
      basis: "recommendation",
      roles: ["ceo", "cfo"],
      requirementIds: ["req_ceo_payback"],
      findingIds: ["fr_roi_evidence"],
      questionIds: ["q_v1_01", "q_v1_09"],
      doneInVersion: 2,
    },
    {
      id: "act_residency",
      title: "State data residency, including embeddings",
      detail: "The CTO asked twice where data and embeddings are stored. The source does not say.",
      basis: "missing_information",
      roles: ["cto", "procurement"],
      requirementIds: ["req_cto_residency"],
      findingIds: ["fr_residency_missing"],
      questionIds: ["q_v1_11", "q_v1_15"],
      doneInVersion: 2,
    },
    {
      id: "act_timeline",
      title: "Align the go-live timeline",
      detail: `The executive summary says ${OPS.execSummaryWeeks} weeks; the plan says ${OPS.implementationWeeks}. Confirm one and define the go-live support period.`,
      basis: "source_fact",
      roles: ["ceo", "ops"],
      requirementIds: ["req_ceo_risk", "req_ops_change"],
      findingIds: ["fr_timeline_conflict", "fr_hypercare_ambiguous"],
      questionIds: ["q_v1_02", "q_v1_23"],
      doneInVersion: 2,
    },
    {
      id: "act_adoption",
      title: "Agree adoption targets with the product team",
      detail: "No adoption or success targets exist. Suggest 30/60/90-day targets for agent usage and containment.",
      basis: "recommendation",
      roles: ["pm"],
      requirementIds: ["req_pm_adoption"],
      findingIds: [],
      questionIds: ["q_v1_17"],
    },
    {
      id: "act_seats",
      title: "Clarify whether seats can be phased",
      detail: "The CFO asked about phasing seats after the pilot (v1 and v2). Operations wants all agents at go-live. Decide before the commercial review.",
      basis: "missing_information",
      roles: ["cfo", "ops"],
      requirementIds: [],
      findingIds: [],
      questionIds: ["q_v1_08", "q_v2_03"],
    },
  ],
};

// ------------------------------------------------------------------ rewrite proposals

const v1Block = (pageId: string, blockId: string) => {
  const b = BROCHURE_V1.pages.find((p) => p.id === pageId)?.blocks.find((x) => x.id === blockId);
  if (!b) throw new Error(`seed: missing block ${pageId}/${blockId}`);
  return b;
};

export const REWRITE_PROPOSALS: RewriteProposal[] = [
  {
    id: "rw_usage",
    brochureId: BROCHURE_ID,
    pageId: "pg_pricing",
    blockId: "blk_pr_usage",
    findingId: "fr_usage_undefined",
    instruction: "Explain what the licence includes in one clear sentence, using the author's addendum.",
    before: v1Block("pg_pricing", "blk_pr_usage"),
    after: {
      id: "blk_pr_usage",
      type: "callout",
      content: {
        tone: "info",
        title: "What the licence includes",
        body: `Up to ${num(MONEY.includedConversationsPerMonth)} AI-handled conversations per month, pooled across channels. Above that, ${inr(MONEY.overagePerConversation)} per conversation, billed quarterly. You are alerted at 80% of the allowance.`,
      },
      source_chunk_ids: ["chk_ad_01"],
      locked: true,
    },
    changeSummary: ["Replaces undefined 'standard usage' with a stated allowance", "Adds the overage price and billing cadence", "Converted to a callout"],
    validation: {
      checks: [
        { kind: "number", label: "Included conversations", before: null, after: num(MONEY.includedConversationsPerMonth), status: "added" },
        { kind: "currency", label: "Overage price", before: null, after: inr(MONEY.overagePerConversation), status: "added" },
        { kind: "commitment", label: "Billing cadence", before: "Not stated", after: "Quarterly in arrears", status: "changed" },
      ],
      requiresReview: true,
      note: "New commercial values come from the author addendum (A.1), not the original source. Author approval required.",
    },
    status: "proposed",
  },
  {
    id: "rw_pricing_table",
    brochureId: BROCHURE_ID,
    pageId: "pg_pricing",
    blockId: "blk_pr_table",
    findingId: "fr_ratecard_table",
    instruction: "Simplify the pricing table without changing the values.",
    before: v1Block("pg_pricing", "blk_pr_table"),
    after: {
      id: "blk_pr_table",
      type: "table",
      content: {
        columns: ["Item", "Price", "Billing"],
        rows: [
          ["Platform licence", `${inr(MONEY.platformLicencePerYear)} / year`, "Annual in advance"],
          ["Agent seats", `${inr(MONEY.seatPerAgentPerMonth)} / agent / month`, "Annual in advance"],
          ["Implementation", `${inr(MONEY.implementationOneTime)} one-time`, "50% on signing, 50% at go-live"],
        ],
        caption: `All prices exclude GST. Proposal assumes ${MONEY.agentSeats} seats.`,
      },
      source_chunk_ids: ["chk_07_01", "chk_07_02", "chk_07_04"],
      locked: true,
    },
    changeSummary: ["Merged unit and price columns", "Removed the unpriced 'additional usage' row (moved to the usage note)"],
    validation: {
      checks: [
        { kind: "currency", label: "Platform licence", before: inr(MONEY.platformLicencePerYear), after: inr(MONEY.platformLicencePerYear), status: "preserved" },
        { kind: "currency", label: "Agent seat", before: inr(MONEY.seatPerAgentPerMonth), after: inr(MONEY.seatPerAgentPerMonth), status: "preserved" },
        { kind: "currency", label: "Implementation", before: inr(MONEY.implementationOneTime), after: inr(MONEY.implementationOneTime), status: "preserved" },
        { kind: "commitment", label: "Additional usage row", before: "On request", after: null, status: "missing" },
      ],
      requiresReview: true,
      note: "All prices preserved. One commercial row was removed: confirm it is covered elsewhere before publishing.",
    },
    status: "proposed",
  },
  {
    id: "rw_rollout_simplify",
    brochureId: BROCHURE_ID,
    pageId: "pg_rollout",
    blockId: "blk_ro_resp",
    instruction: "Explain this for a non-technical executive in two short lines.",
    before: v1Block("pg_rollout", "blk_ro_resp"),
    after: {
      id: "blk_ro_resp",
      type: "list",
      content: {
        items: [
          "SRM Hospitals commits a project owner and two experts for about 6 hours a week each",
          "ZenoHosp trains the trainers; SRM Hospitals leads change within its support teams",
        ],
        ordered: false,
      },
      source_chunk_ids: ["chk_06_02", "chk_06_03"],
      locked: false,
    },
    changeSummary: ["Three bullets condensed to two", "Kept the 6-hour weekly commitment"],
    validation: {
      checks: [
        { kind: "number", label: "Expert time", before: "~6 h/week each", after: "about 6 hours a week each", status: "preserved" },
        { kind: "commitment", label: "Change management owner", before: "SRM Hospitals", after: "SRM Hospitals", status: "preserved" },
        { kind: "commitment", label: "API access and pilot agents", before: "Listed", after: null, status: "missing" },
      ],
      requiresReview: true,
      note: "Number-preserving checks pass, but two SRM Hospitals responsibilities were dropped. Review before applying.",
    },
    status: "proposed",
  },
];

// ------------------------------------------------------------------ publish settings

export const PUBLISH_SETTINGS: PublishSettings = {
  brochureId: BROCHURE_ID,
  shareToken: SHARE_TOKEN,
  sharePath: SHARE_PATH,
  liveVersion: 2,
  roleEntryLinks: ROLE_IDS.map((role) => ({ role, label: ROLE_LABEL[role], path: `${SHARE_PATH}?role=${role}` })),
  expiresAt: DATES.linkExpires,
  anonymousAccess: true,
  requireEmail: false,
  languages: ["en", "hi", "ta", "ml"],
  analytics: "pseudonymous",
  allowVoice: true,
  shareUnresolvedWithAuthor: true,
};

// ------------------------------------------------------------------ activity feed (newest first)

export const ACTIVITY: ActivityEvent[] = [
  { id: "ev_14", at: "2026-12-16T10:11:00+05:30", kind: "question", actor: "Operations · SRM Hospitals", text: "asked “Who runs change management for our agents?” on Rollout & support", href: `/app/brochures/${BROCHURE_ID}/analytics`, demo: true },
  { id: "ev_13", at: "2026-12-15T12:24:00+05:30", kind: "question", actor: "Procurement · SRM Hospitals", text: "left an unresolved question on Terms & next steps", href: `/app/brochures/${BROCHURE_ID}/analytics`, demo: true },
  { id: "ev_12", at: "2026-12-12T16:05:00+05:30", kind: "reader", actor: "CTO · SRM Hospitals", text: "read the new Security & data residency page", href: `/app/brochures/${BROCHURE_ID}/analytics`, demo: true },
  { id: "ev_11", at: "2026-12-10T11:34:00+05:30", kind: "reader", actor: "CFO · SRM Hospitals", text: "opened v2 — pricing questions answered from the source", href: `/app/brochures/${BROCHURE_ID}/analytics`, demo: true },
  { id: "ev_10", at: DATES.v2Published, kind: "publish", actor: AUTHOR.name, text: "published v2 to the same link", href: `/app/brochures/${BROCHURE_ID}/versions` },
  { id: "ev_09", at: DATES.addendumAdded, kind: "edit", actor: AUTHOR.name, text: "added an addendum: usage definition, payback model, data residency", href: `/app/documents/${DOC_ID}` },
  { id: "ev_08", at: "2026-12-06T09:00:00+05:30", kind: "insight", actor: "LESS.", text: "Collective insight: 5 unmet requirements across 6 stakeholders", href: `/app/brochures/${BROCHURE_ID}/collective`, demo: true },
  { id: "ev_07", at: "2026-12-02T09:52:00+05:30", kind: "friction", actor: "Furrow AI", text: "Repeated friction on Pricing — 4 of 6 questions unresolved", href: `/app/brochures/${BROCHURE_ID}/analytics`, demo: true },
  { id: "ev_06", at: "2026-11-27T11:05:00+05:30", kind: "reader", actor: "CFO · SRM Hospitals", text: "opened the proposal and revisited Pricing three times", href: `/app/brochures/${BROCHURE_ID}/analytics`, demo: true },
  { id: "ev_05", at: DATES.v1Published, kind: "publish", actor: AUTHOR.name, text: "published v1 with six role entry links", href: `/app/brochures/${BROCHURE_ID}/publish` },
  { id: "ev_04", at: DATES.v1Generated, kind: "generate", actor: "LESS.", text: `generated a ${BROCHURE_V1.pages.length}-page brochure linked to ${V1_LINKED_CHUNKS} source passages`, href: `/app/brochures/${BROCHURE_ID}/studio` },
  { id: "ev_03", at: DATES.documentAnalysed, kind: "friction", actor: "Furrow AI", text: `found ${FRICTION_FINDINGS.length} source friction points, ${HIGH_FINDINGS} high severity`, href: `/app/documents/${DOC_ID}/friction` },
  { id: "ev_02", at: DATES.documentAnalysed, kind: "analysis", actor: "LESS.", text: `mapped ${REQUIREMENTS.length} requirements for ${ROLE_IDS.length} stakeholders — ${GAP_COUNT} gaps`, href: `/app/documents/${DOC_ID}/intelligence` },
  { id: "ev_01", at: DATES.documentUploaded, kind: "upload", actor: AUTHOR.name, text: "uploaded SRM_Hospitals_ZenoHosp_Proposal_v3.pdf (12 pages)", href: `/app/documents/${DOC_ID}` },
];

// ------------------------------------------------------------------ workspace

export const WORKSPACE: Workspace = {
  id: WORKSPACE_ID,
  name: SELLER,
  plan: "Business (demo)",
  members: [
    { id: "u_kavya", name: AUTHOR.name, title: AUTHOR.title, initials: AUTHOR.initials },
    { id: "u_dev", name: "Dev Raman", title: "Account Executive", initials: "DR" },
    { id: "u_anu", name: "Anu Joseph", title: "Content Designer", initials: "AJ" },
  ],
  privacy: {
    inference: "local",
    models: [
      { task: "Answers & rewrites", model: "qwen2.5:7b-instruct", runtime: "Ollama (local)" },
      { task: "Embeddings", model: "bge-small-en-v1.5", runtime: "Local" },
      { task: "Speech to text", model: "faster-whisper small", runtime: "Local" },
      { task: "Text to speech", model: "Piper", runtime: "Local" },
    ],
    eventRetentionDays: 90,
    rawAudioRetention: false,
    readerTracking: "pseudonymous",
  },
};

export const BUYER_NAME = BUYER;

// ------------------------------------------------------------------ connectors (simulated)

export const CONNECTORS: ConnectorInfo[] = [
  {
    id: "paperflite",
    name: "Paperflite",
    description: "Import approved sales collateral from your content library.",
    sampleItems: [
      { id: "pf_1", title: "ZenoHosp — Platform Overview 2027", filename: "ZenoHosp_Platform_Overview_2027.pdf", sizeBytes: 1_840_000, updated: "2026-12-02" },
      { id: "pf_2", title: "Security & Compliance Whitepaper", filename: "ZenoHosp_Security_Whitepaper.pdf", sizeBytes: 960_000, updated: "2026-11-18" },
      { id: "pf_3", title: "Logistics Support Automation — Case Summary", filename: "Logistics_Case_Summary.pptx", sizeBytes: 3_200_000, updated: "2026-10-30" },
    ],
  },
  {
    id: "google_drive",
    name: "Google Drive",
    description: "Pick PDFs, Docs and Slides from a shared drive.",
    sampleItems: [
      { id: "gd_1", title: "SRM Hospitals — Discovery call notes", filename: "SRM_Hospitals_Discovery_Notes.docx", sizeBytes: 210_000, updated: "2026-11-12" },
      { id: "gd_2", title: "Implementation playbook (10 weeks)", filename: "Implementation_Playbook.pdf", sizeBytes: 1_120_000, updated: "2026-11-20" },
    ],
  },
  {
    id: "salesforce",
    name: "Salesforce",
    description: "Attach files and opportunity context from CRM records.",
    sampleItems: [
      { id: "sf_1", title: "Opportunity: SRM Hospitals — Support Automation", filename: "SRM_Hospitals_Opportunity_Files.pdf", sizeBytes: 640_000, updated: "2026-12-05" },
      { id: "sf_2", title: "Mutual action plan — SRM Hospitals", filename: "SRM_Hospitals_Mutual_Action_Plan.docx", sizeBytes: 180_000, updated: "2026-12-08" },
    ],
  },
];
