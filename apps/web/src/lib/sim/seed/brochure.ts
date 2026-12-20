/**
 * Brochure v1 (generated from the source, 8 pages) and v2 (after reader feedback, 9 pages).
 * Every factual block lists the source chunks it relies on. Page ids are stable across
 * versions so analytics can compare v1 vs v2 page by page.
 */
import type { Block, Brochure, ChartDatum, ChartKind, Page } from "@/lib/types";
import {
  ANNUAL_SAVINGS_V2,
  AUTHOR,
  BROCHURE_ID,
  DATES,
  DOC_ID,
  MONEY,
  OPS,
  PAYBACK_MONTHS,
  PROPOSAL_TITLE,
  RECURRING_PER_YEAR,
  SEATS_PER_YEAR,
  YEAR1_TOTAL,
  inr,
  inrCompact,
  num,
  pct,
} from "../constants";
import type { BrochureVersion, SimBrochure } from "../types";
import { ROLE_LABEL } from "./stakeholders";

// ------------------------------------------------------------------ block helpers

const L = ROLE_LABEL;
type Opts = { locked?: boolean };

const h = (id: string, text: string, chunks: string[], level: 1 | 2 | 3 = 1): Block => ({
  id,
  type: "heading",
  content: { text, level },
  source_chunk_ids: chunks,
  locked: false,
});
const p = (id: string, html: string, chunks: string[], o: Opts = {}): Block => ({
  id,
  type: "text",
  content: { html },
  source_chunk_ids: chunks,
  locked: !!o.locked,
});
const ul = (id: string, items: string[], chunks: string[], o: Opts & { ordered?: boolean } = {}): Block => ({
  id,
  type: "list",
  content: { items, ordered: !!o.ordered },
  source_chunk_ids: chunks,
  locked: !!o.locked,
});
const metric = (id: string, label: string, value: string, chunks: string[], unit?: string, note?: string, o: Opts = {}): Block => ({
  id,
  type: "metric",
  content: { label, value, unit, note },
  source_chunk_ids: chunks,
  locked: !!o.locked,
});
const table = (id: string, columns: string[], rows: string[][], chunks: string[], caption?: string, o: Opts = {}): Block => ({
  id,
  type: "table",
  content: { columns, rows, caption },
  source_chunk_ids: chunks,
  locked: !!o.locked,
});
const callout = (id: string, tone: "info" | "warning" | "success", title: string, body: string, chunks: string[], o: Opts = {}): Block => ({
  id,
  type: "callout",
  content: { tone, title, body },
  source_chunk_ids: chunks,
  locked: !!o.locked,
});

// ------------------------------------------------------------------ shared pages (unchanged v1 → v2)

/** Prebuilt visual (donut, progress, compare, timeline, funnel, steps) — see components/brochure/VisualBlocks. */
const viz = (id: string, kind: ChartKind, title: string, data: ChartDatum[], chunks: string[], extra: { unit?: string; max?: number } & Opts = {}): Block => {
  const { locked = false, ...rest } = extra;
  return { id, type: "chart", content: { kind, title, data, ...rest }, source_chunk_ids: chunks, locked };
};

const challenge: Page = {
  id: "pg_challenge",
  title: "The challenge",
  order: 2,
  role_tags: [L.ceo, L.pm, L.ops],
  blocks: [
    h("blk_ch_h", "Volume is growing faster than the team", ["chk_02_01"]),
    p(
      "blk_ch_text",
      `<p>Ticket volume grew <strong>22% year on year</strong>, and peak season runs at about 1.6× the monthly average. Email customers wait a median <strong>6 hours</strong> for a first response, and CSAT has fallen from 4.2 to 3.8 over four quarters.</p>`,
      ["chk_02_01", "chk_02_02"],
    ),
    metric("blk_ch_m_csat", "Customer satisfaction", "3.8", ["chk_02_02"], "/ 5", "Down from 4.2 over four quarters"),
    metric("blk_ch_m_aht", "Tier-1 handle time", "7.5", ["chk_02_03"], "min", "About 4 minutes of it is lookup"),
    viz(
      "blk_ch_v_csat",
      "compare",
      "Customer satisfaction over four quarters",
      [
        { label: "Four quarters ago", value: 4.2 },
        { label: "Today", value: 3.8 },
      ],
      ["chk_02_02"],
      { unit: "/ 5" },
    ),
    viz(
      "blk_ch_v_aht",
      "donut",
      "Where a tier-1 agent's 7.5 minutes go",
      [
        { label: "Looking up orders and shipments", value: 4, note: "Switching between desk, OMS and carrier tracking" },
        { label: "Resolving the query", value: 3.5 },
      ],
      ["chk_02_03"],
      { unit: "min" },
    ),
    ul(
      "blk_ch_list",
      [
        "Agents switch between the ticketing desk, order management and carrier tracking for one query",
        "Delivery-status questions are the most common complaint",
        "Temporary agents are added every peak season",
      ],
      ["chk_02_01", "chk_02_02", "chk_02_03"],
    ),
  ],
};

const solution: Page = {
  id: "pg_solution",
  title: "How it works",
  order: 3,
  role_tags: [L.pm, L.cto, L.ops],
  blocks: [
    h("blk_so_h", "Automated answers for routine queries, full context for agents", ["chk_03_01"]),
    p(
      "blk_so_text",
      `<p>The ZenoHosp assistant answers customers directly from SRM Hospitals' order, shipment and billing data and a curated policy knowledge base. Every answer cites the record or policy it used.</p><p>When the assistant cannot resolve a case, the agent gets a suggested reply, a case summary and the shipment timeline inside the desk they already use.</p>`,
      ["chk_03_01", "chk_03_02"],
    ),
    table(
      "blk_so_channels",
      ["", "At launch", "Roadmap"],
      [
        ["Channels", "Web chat, email, messaging", "Voice (IVR), H2 2027"],
        ["Languages", OPS.languages.join(", "), "—"],
      ],
      ["chk_03_03"],
    ),
    viz(
      "blk_so_v_flow",
      "steps",
      "What happens to a customer query",
      [
        { label: "Customer asks", value: 0, note: "Web chat, email or messaging" },
        { label: "Intent routed", value: 0, note: "Classified and matched to a use case" },
        { label: "Records fetched", value: 0, note: "Order, shipment and billing data, read-only" },
        { label: "Cited answer", value: 0, note: "Every answer names its record or policy" },
        { label: "Agent fallback", value: 0, note: "Low confidence goes to an agent with full context" },
      ],
      ["chk_03_01", "chk_03_02", "chk_04_01"],
    ),
  ],
};

const rollout = (v: 1 | 2): Page => ({
  id: "pg_rollout",
  title: v === 1 ? "Rollout & support" : "Rollout & support",
  order: v === 1 ? 5 : 6,
  role_tags: [L.ops, L.pm, L.cto],
  blocks: [
    h("blk_ro_h", `${OPS.implementationWeeks} weeks from kickoff to all channels`, ["chk_06_01"]),
    table(
      "blk_ro_phases",
      ["Weeks", "Phase", "Outcome"],
      [
        ["1–2", "Discovery", "Use cases, test set and success criteria agreed"],
        ["3–5", "Build", "Connectors live, knowledge base curated"],
        ["6–8", "Pilot", "10 agents on web chat"],
        ["9–10", "Rollout", "All channels, all agents"],
      ],
      ["chk_06_01"],
    ),
    viz(
      "blk_ro_v_timeline",
      "timeline",
      `${OPS.implementationWeeks}-week rollout plan`,
      [
        { label: "Discovery", start: 0, value: 2, note: "Use cases and test set agreed" },
        { label: "Build", start: 2, value: 3, note: "Connectors live, knowledge base curated" },
        { label: "Pilot", start: 5, value: 3, note: "10 agents on web chat" },
        { label: "Rollout", start: 8, value: 2, note: "All channels, all agents" },
      ],
      ["chk_06_01"],
      { unit: "weeks" },
    ),
    viz(
      "blk_ro_v_golive",
      "progress",
      "Go-live bar",
      [{ label: "Answer accuracy needed on the agreed test set", value: 92, note: "Plus sign-off from SRM Hospitals' project owner" }],
      ["chk_06_04"],
      { unit: "%", max: 100 },
    ),
    ul(
      "blk_ro_resp",
      [
        "SRM Hospitals: a project owner, API access, two subject-matter experts (~6 h/week each) and pilot agents",
        "ZenoHosp: two train-the-trainer sessions and self-paced material",
        "Change management within SRM Hospitals' support teams stays with SRM Hospitals",
      ],
      ["chk_06_02", "chk_06_03"],
    ),
    callout(
      "blk_ro_golive",
      "info",
      "Go-live criteria",
      "Go-live proceeds when the pilot reaches at least 92% answer accuracy on the agreed test set and SRM Hospitals' project owner signs off.",
      ["chk_06_04"],
    ),
    table(
      "blk_ro_sla",
      ["Service", "Commitment"],
      [
        ["Availability", `${OPS.uptime} monthly, service credits up to 20%`],
        ["P1 incident", `${OPS.p1ResponseHours} hour response, 24×7`],
        ["P2 incident", `${OPS.p2ResponseHours} business hours`],
        ["Go-live support", v === 1 ? "Enhanced support for an initial period" : `${OPS.hypercareWeeks} weeks of hypercare after full rollout`],
      ],
      v === 1 ? ["chk_08_01", "chk_08_02", "chk_08_03"] : ["chk_08_01", "chk_08_02", "chk_ad_04"],
      "Support is included in the licence.",
    ),
  ],
});

const terms: Page = {
  id: "pg_terms",
  title: "Terms & next steps",
  order: 8,
  role_tags: [L.procurement, L.cfo, L.ceo],
  blocks: [
    h("blk_te_h", "Terms at a glance", ["chk_11_01"]),
    table(
      "blk_te_table",
      ["Term", "Detail"],
      [
        ["Initial term", "24 months, then annual renewal (60 days' notice)"],
        ["Price protection", "Licence and seat prices fixed for the initial term"],
        ["Liability", "Capped at fees paid in the previous 12 months; confidentiality and data-protection breaches excluded from the cap"],
        ["Termination", "For material breach not remedied within 30 days; data returned or deleted within 30 days"],
        ["Validity", "Proposal valid until 31 January 2027"],
      ],
      ["chk_11_01", "chk_11_02", "chk_11_03", "chk_11_04"],
      "Summary only. The contract wording prevails.",
      { locked: true },
    ),
    ul(
      "blk_te_next",
      ["Technical deep-dive with the CTO office", "Commercial review with finance and procurement", "Contract signature for kickoff on 11 January 2027"],
      ["chk_12_01"],
      { ordered: true },
    ),
  ],
};

// ------------------------------------------------------------------ v1

const V1_PAGES: Page[] = [
  {
    id: "pg_overview",
    title: "Overview",
    order: 1,
    role_tags: [L.ceo, L.cfo, L.cto, L.pm, L.procurement, L.ops],
    blocks: [
      h("blk_ov_h", "Resolve routine support queries automatically — and give agents full context for the rest", ["chk_01_01"]),
      p(
        "blk_ov_text",
        `<p>ZenoHosp proposes an AI support-automation platform for SRM Hospitals. It answers routine shipment, delivery and billing queries across chat, email and messaging, and hands complex cases to agents with full context.</p>`,
        ["chk_01_01"],
      ),
      metric("blk_ov_m_tickets", "Tickets per month", num(OPS.ticketsPerMonth), ["chk_01_02"], undefined, `Handled by ${OPS.supportAgents} agents today`),
      metric("blk_ov_m_defl", "Expected tier-1 deflection", pct(OPS.claimedDeflection), ["chk_01_02"], undefined, "Tier-1 is 60% of volume"),
      metric("blk_ov_m_live", "Time to go-live", String(OPS.execSummaryWeeks), ["chk_01_03"], "weeks", "From kickoff"),
      viz(
        "blk_ov_v_funnel",
        "funnel",
        "Where the monthly tickets go",
        [
          { label: "All tickets", value: OPS.ticketsPerMonth, note: "Per month today" },
          { label: "Tier-1 (routine)", value: Math.round(OPS.ticketsPerMonth * OPS.tier1Share) },
          { label: "Resolved automatically", value: Math.round(OPS.ticketsPerMonth * OPS.tier1Share * OPS.claimedDeflection), note: "Expected" },
        ],
        ["chk_01_02"],
      ),
    ],
  },
  challenge,
  solution,
  {
    id: "pg_architecture",
    title: "Architecture & security",
    order: 4,
    role_tags: [L.cto],
    blocks: [
      h("blk_ar_h", "Read-only connectors, cited answers, agent fallback", ["chk_04_01"]),
      p(
        "blk_ar_text",
        `<p>An intent router classifies each message, retrieves the relevant records through read-only connectors and passes a compact context to the answer model (RAG). Low-confidence answers go to an agent instead of the customer.</p>`,
        ["chk_04_01"],
      ),
      table(
        "blk_ar_integrations",
        ["System", "Method", "Access"],
        [
          ["Ticketing desk", "REST", "Read / write notes"],
          ["Order management", "REST", "Read-only"],
          ["Carrier tracking", "Webhook", "Read-only"],
          ["Billing ledger", "Nightly export", "Read-only"],
        ],
        ["chk_04_02", "chk_04_03"],
        "API: REST with OAuth 2.0 client credentials, 50 requests/second per tenant.",
      ),
      ul(
        "blk_ar_security",
        ["SAML 2.0 single sign-on and role-based access", "Encryption in transit (TLS 1.2+) and at rest (AES-256)", "ISO/IEC 27001 certified; annual penetration test"],
        ["chk_05_01", "chk_05_02", "chk_05_03"],
      ),
    ],
  },
  rollout(1),
  {
    id: "pg_pricing",
    title: "Pricing",
    order: 6,
    role_tags: [L.cfo, L.procurement, L.ceo],
    blocks: [
      h("blk_pr_h", "Investment", ["chk_07_01"]),
      table(
        "blk_pr_table",
        ["Item", "Unit", "Price", "Billing"],
        [
          ["Platform licence", "per year", inr(MONEY.platformLicencePerYear), "Annual in advance"],
          ["Agent seat", "per agent per month", inr(MONEY.seatPerAgentPerMonth), "Annual in advance"],
          ["Implementation", "one-time", inr(MONEY.implementationOneTime), "50% on signing, 50% at go-live"],
          ["Additional usage", "per usage block", "On request", "Quarterly in arrears"],
        ],
        ["chk_07_01", "chk_07_02", "chk_07_04"],
        `All prices exclude GST (${pct(MONEY.gstRate)}). Proposal assumes ${MONEY.agentSeats} seats.`,
        { locked: true },
      ),
      p(
        "blk_pr_usage",
        `<p>The licence includes standard usage of the AI assistant. Usage materially above standard levels may be subject to additional charges, agreed in good faith based on the first year's usage profile.</p>`,
        ["chk_07_03"],
        { locked: true },
      ),
    ],
  },
  {
    id: "pg_impact",
    title: "Business impact",
    order: 7,
    role_tags: [L.ceo, L.cfo, L.pm],
    blocks: [
      h("blk_im_h", "Faster answers, lower cost to serve", ["chk_09_01"]),
      metric("blk_im_m_cost", "Support cost reduction", `up to ${pct(OPS.claimedCostReduction)}`, ["chk_09_01"], undefined, "At steady state"),
      p(
        "blk_im_text",
        `<p>We expect the containment rate to exceed 30% within three months of go-live, and chat first-response time to fall below one minute. Automated tier-1 handling also reduces the need for temporary peak-season agents.</p>`,
        ["chk_09_02", "chk_09_03"],
      ),
      {
        id: "blk_im_chart",
        type: "chart",
        content: {
          kind: "compare",
          title: "Reference deployment: CSAT before and after",
          unit: "/ 5",
          data: [
            { label: "Before", value: OPS.referenceCsatBefore },
            { label: "After 6 months", value: OPS.referenceCsatAfter },
          ],
        },
        source_chunk_ids: ["chk_10_01", "chk_10_02"],
        locked: false,
      },
    ],
  },
  { ...terms, order: 8 },
];

// ------------------------------------------------------------------ v2 (after feedback)

const V2_PAGES: Page[] = [
  {
    ...V1_PAGES[0]!,
    blocks: V1_PAGES[0]!.blocks.map((b) =>
      b.id === "blk_ov_m_live"
        ? metric("blk_ov_m_live", "Time to go-live", String(OPS.implementationWeeks), ["chk_06_01", "chk_ad_04"], "weeks", `Plus ${OPS.hypercareWeeks} weeks of hypercare`)
        : b,
    ),
  },
  challenge,
  solution,
  {
    ...V1_PAGES[3]!,
    title: "Architecture & integrations",
    blocks: V1_PAGES[3]!.blocks.filter((b) => b.id !== "blk_ar_security"),
  },
  {
    id: "pg_security",
    title: "Security & data residency",
    order: 5,
    role_tags: [L.cto, L.procurement],
    blocks: [
      h("blk_se_h", "Your data stays in India", ["chk_ad_03"]),
      table(
        "blk_se_table",
        ["Control", "Detail"],
        [
          ["Data residency", "Stored and processed in India — Mumbai primary, Hyderabad disaster recovery"],
          ["Encryption", "TLS 1.2+ in transit, AES-256 at rest"],
          ["Model training", "SRM Hospitals data is never used to train shared models"],
          ["Access", "SAML 2.0 SSO, role-based access, audit log of admin actions"],
          ["Assurance", "ISO/IEC 27001; annual third-party penetration test (summary under NDA)"],
        ],
        ["chk_ad_03", "chk_05_01", "chk_05_02", "chk_05_03"],
      ),
      callout(
        "blk_se_callout",
        "success",
        "Includes logs and embeddings",
        "Conversation logs and embeddings are covered by the same residency commitment. No data leaves India without SRM Hospitals' written approval.",
        ["chk_ad_03"],
      ),
    ],
  },
  rollout(2),
  {
    id: "pg_pricing",
    title: "Pricing",
    order: 7,
    role_tags: [L.cfo, L.procurement, L.ceo],
    blocks: [
      h("blk_pr_h", "Investment", ["chk_07_01"]),
      metric("blk_pr_m_year1", "Year-1 total", inrCompact(YEAR1_TOTAL), ["chk_07_01", "chk_07_02"], undefined, `${inr(YEAR1_TOTAL)} excl. GST, ${MONEY.agentSeats} seats`, {
        locked: true,
      }),
      metric("blk_pr_m_recurring", "Recurring from Year 2", inrCompact(RECURRING_PER_YEAR), ["chk_07_01", "chk_11_01"], "/ year", "Prices fixed for 24 months", { locked: true }),
      table(
        "blk_pr_table",
        ["Item", "Price", "Year-1", "Billing"],
        [
          ["Platform licence", `${inr(MONEY.platformLicencePerYear)} / year`, inr(MONEY.platformLicencePerYear), "Annual in advance"],
          ["Agent seats", `${inr(MONEY.seatPerAgentPerMonth)} / agent / month × ${MONEY.agentSeats}`, inr(SEATS_PER_YEAR), "Annual in advance"],
          ["Implementation", "One-time", inr(MONEY.implementationOneTime), "50% on signing, 50% at go-live"],
          ["Year-1 total", "", inr(YEAR1_TOTAL), "Excl. GST"],
        ],
        ["chk_07_01", "chk_07_02", "chk_07_04"],
        `All prices exclude GST (${pct(MONEY.gstRate)}).`,
        { locked: true },
      ),
      viz(
        "blk_pr_v_split",
        "donut",
        "Year-1 cost split (₹ lakh, excl. GST)",
        [
          { label: "Agent seats", value: SEATS_PER_YEAR / 100_000, note: `${MONEY.agentSeats} seats × 12 months` },
          { label: "Platform licence", value: MONEY.platformLicencePerYear / 100_000, note: "Annual" },
          { label: "Implementation", value: MONEY.implementationOneTime / 100_000, note: "One-time" },
        ],
        ["chk_07_01", "chk_07_02"],
        { unit: "₹ lakh", locked: true },
      ),
      callout(
        "blk_pr_usage",
        "info",
        "What the licence includes",
        `Up to ${num(MONEY.includedConversationsPerMonth)} AI-handled conversations per month, pooled across channels. Above that, ${inr(MONEY.overagePerConversation)} per conversation, billed quarterly. You are alerted at 80% of the allowance.`,
        ["chk_ad_01"],
        { locked: true },
      ),
    ],
  },
  {
    id: "pg_impact",
    title: "Business impact",
    order: 8,
    role_tags: [L.ceo, L.cfo, L.pm],
    blocks: [
      h("blk_im_h", "Payback in about " + PAYBACK_MONTHS + " months, without reducing headcount", ["chk_ad_02"]),
      metric("blk_im_m_payback", "Payback period", String(PAYBACK_MONTHS), ["chk_ad_02"], "months", "After go-live"),
      metric("blk_im_m_savings", "Annual savings", inrCompact(ANNUAL_SAVINGS_V2), ["chk_ad_02"], undefined, `${MONEY.avoidedHires} avoided peak-season hires`),
      {
        id: "blk_im_chart_payback",
        type: "chart",
        content: {
          kind: "line",
          title: "Cumulative savings vs Year-1 cost (₹ lakh)",
          data: [0, 2, 4, 6, 8, 10, 12].map((m) => ({
            label: `M${m}`,
            value: Math.round((ANNUAL_SAVINGS_V2 / 12) * m / 1_000) / 100 - Math.round(YEAR1_TOTAL / 1_000) / 100,
          })),
        },
        source_chunk_ids: ["chk_ad_02", "chk_07_04"],
        locked: false,
      },
      callout(
        "blk_im_assumptions",
        "warning",
        "Assumptions",
        `Savings assume ${MONEY.avoidedHires} planned peak-season hires are avoided at ${inr(MONEY.loadedCostPerAgentPerYear)} loaded cost each (SRM Hospitals finance figures). No headcount reduction is assumed. Containment means conversations resolved without an agent.`,
        ["chk_ad_02", "chk_09_02"],
      ),
      {
        id: "blk_im_chart",
        type: "chart",
        content: {
          kind: "compare",
          title: "Reference deployment: CSAT before and after",
          unit: "/ 5",
          data: [
            { label: "Before", value: OPS.referenceCsatBefore },
            { label: "After 6 months", value: OPS.referenceCsatAfter },
          ],
        },
        source_chunk_ids: ["chk_10_01", "chk_10_02"],
        locked: false,
      },
    ],
  },
  { ...terms, order: 9 },
];

// ------------------------------------------------------------------ exports

export const SIM_BROCHURE: SimBrochure = {
  id: BROCHURE_ID,
  documentId: DOC_ID,
  title: PROPOSAL_TITLE,
  theme: { primary: "#0B7D93", font: "Geist" },
  createdAt: DATES.v1Generated,
  liveVersion: 2,
};

export const BROCHURE_V1: BrochureVersion = {
  brochureId: BROCHURE_ID,
  version: 1,
  label: "v1 — Generated from source",
  status: "superseded",
  createdAt: DATES.v1Generated,
  publishedAt: DATES.v1Published,
  author: AUTHOR.name,
  documentId: DOC_ID,
  changeSummary: ["Generated 8 pages from the 12-page proposal", "Pricing and terms blocks locked", "Role paths for 6 stakeholders"],
  pages: V1_PAGES,
};

export const BROCHURE_V2: BrochureVersion = {
  brochureId: BROCHURE_ID,
  version: 2,
  label: "v2 — Clarified pricing, payback, security",
  status: "published",
  createdAt: DATES.v2Generated,
  publishedAt: DATES.v2Published,
  author: AUTHOR.name,
  documentId: DOC_ID,
  changeSummary: [
    '"Standard usage" defined; Year-1 total shown on the pricing page',
    "Payback model added with explicit assumptions (replaces the 40% claim)",
    "New Security & data residency page (India-only residency)",
    "Go-live timeline aligned to 10 weeks; 4-week hypercare defined",
  ],
  pages: V2_PAGES,
};

export const SEED_VERSIONS: BrochureVersion[] = [BROCHURE_V1, BROCHURE_V2];

/** Convert a version into the API `Brochure` shape used by BrochureRenderer / ReaderExperience. */
export function toReaderBrochure(v: BrochureVersion, b: SimBrochure = SIM_BROCHURE): Brochure {
  return {
    id: b.id,
    title: b.title,
    version: v.version,
    status: v.status === "draft" ? "draft" : "published",
    theme: b.theme,
    pages: [...v.pages].sort((x, y) => x.order - y.order),
  };
}

export function findPage(v: BrochureVersion, pageId: string): Page | undefined {
  return v.pages.find((pg) => pg.id === pageId);
}

/** Page title by id, looking in v2 first then v1. */
export function pageTitle(pageId: string): string {
  return findPage(BROCHURE_V2, pageId)?.title ?? findPage(BROCHURE_V1, pageId)?.title ?? pageId;
}
