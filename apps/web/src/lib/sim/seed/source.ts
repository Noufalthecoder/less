/**
 * Seed source document: the 12-page proposal from ZenoHosp to SRM Hospitals,
 * split into ~40 source chunks (blueprint §4.2) plus a 4-chunk author addendum used by v2.
 *
 * Intentional weaknesses (so Intelligence and Furrow AI have something real to find):
 *  - "standard usage" is never defined (chk_07_03)
 *  - the 40% cost-reduction claim has no supporting model (chk_09_01)
 *  - exec summary says 8 weeks, implementation plan says 10 (chk_01_03 vs chk_06_01)
 *  - data residency is not specified (chk_05_*)
 *  - no adoption targets anywhere
 */
import { BUYER, DATES, DOC_ID, MONEY, OPS, PROPOSAL_TITLE, SELLER, SEATS_PER_YEAR, YEAR1_TOTAL, AUTHOR, ANNUAL_SAVINGS_V2, PAYBACK_MONTHS, inr, num, pct } from "../constants";
import type { SourceChunk, SourceDocument, SourcePage, SourceSection } from "../types";

type ChunkSeed = Omit<SourceChunk, "origin" | "kind" | "sectionId"> & Partial<Pick<SourceChunk, "kind" | "origin">>;

const SECTION_TITLES: [number, string][] = [
  [1, "Executive summary"],
  [2, "Current state at SRM Hospitals"],
  [3, "Solution overview"],
  [4, "Architecture and integrations"],
  [5, "Security and compliance"],
  [6, "Implementation plan"],
  [7, "Commercials"],
  [8, "Service levels and support"],
  [9, "Expected business impact"],
  [10, "Reference deployment"],
  [11, "Commercial terms"],
  [12, "Next steps"],
];

const sectionId = (n: number) => `sec_${String(n).padStart(2, "0")}`;

const RAW: ChunkSeed[] = [
  // 1 — Executive summary
  {
    id: "chk_01_01",
    page: 1,
    section: "1. Executive summary",
    text: `${SELLER} proposes an AI customer-support automation platform for ${BUYER} that resolves routine shipment, delivery and billing queries automatically across chat, email and messaging, and hands complex cases to agents with full context.`,
    entities: [SELLER, BUYER],
  },
  {
    id: "chk_01_02",
    page: 1,
    section: "1. Executive summary",
    text: `SRM Hospitals' ${OPS.supportAgents} agents handle about ${num(OPS.ticketsPerMonth)} tickets a month; ${pct(OPS.tier1Share)} are tier-1 queries such as "where is my shipment". We expect the platform to deflect around ${pct(OPS.claimedDeflection)} of tier-1 volume.`,
    entities: [`${OPS.supportAgents} agents`, `${num(OPS.ticketsPerMonth)} tickets/month`, pct(OPS.claimedDeflection)],
  },
  {
    id: "chk_01_03",
    page: 1,
    section: "1. Executive summary",
    text: `The platform can be live within ${OPS.execSummaryWeeks} weeks of kickoff, with measurable impact in the first quarter and up to ${pct(OPS.claimedCostReduction)} lower support cost at steady state.`,
    entities: [`${OPS.execSummaryWeeks} weeks`, pct(OPS.claimedCostReduction)],
  },
  // 2 — Problem
  {
    id: "chk_02_01",
    page: 2,
    section: "2.1 Ticket volume and mix",
    text: `Ticket volume grew 22% year on year, driven by e-commerce parcel deliveries. Peak-season volume (October–December) runs about 1.6× the monthly average, and SRM Hospitals currently adds temporary agents to cope.`,
    entities: ["22% YoY", "1.6× peak"],
  },
  {
    id: "chk_02_02",
    page: 2,
    section: "2.2 Response times",
    text: `Median first-response time is 6 hours on email and 11 minutes on chat. Customer satisfaction (CSAT) has fallen from 4.2 to 3.8 over four quarters, with delivery-status queries the most common complaint.`,
    entities: ["6 h email FRT", "CSAT 4.2 → 3.8"],
  },
  {
    id: "chk_02_03",
    page: 2,
    section: "2.3 Agent workload",
    text: `Agents switch between the ticketing desk, the order management system and the carrier tracking portal to answer a single query. Average handle time for a tier-1 query is 7.5 minutes, of which roughly 4 minutes is lookup.`,
    entities: ["AHT 7.5 min"],
  },
  // 3 — Solution
  {
    id: "chk_03_01",
    page: 3,
    section: "3.1 What the platform does",
    text: `The ZenoHosp assistant answers customers directly using SRM Hospitals' order, shipment and billing data, and a curated knowledge base of policies. Answers are generated with retrieval-augmented generation (RAG) and always cite the record or policy used.`,
    entities: ["RAG"],
  },
  {
    id: "chk_03_02",
    page: 3,
    section: "3.2 Agent assist",
    text: `For cases the assistant does not resolve, agents receive a suggested reply, a case summary and the relevant shipment timeline inside their existing desk, so the customer never repeats themselves.`,
  },
  {
    id: "chk_03_03",
    page: 3,
    section: "3.3 Channels and languages",
    text: `Supported channels at launch: web chat, email and messaging. Supported languages: ${OPS.languages.join(", ")}. Voice (IVR) is on the roadmap for the second half of 2027.`,
    entities: OPS.languages.slice(),
    kind: "list",
  },
  // 4 — Architecture
  {
    id: "chk_04_01",
    page: 4,
    section: "4.1 Architecture",
    text: `An intent router classifies each incoming message, retrieves the relevant records through read-only connectors, and passes a compact context to the answer model. Low-confidence answers are routed to an agent rather than sent.`,
    entities: ["intent router"],
  },
  {
    id: "chk_04_02",
    page: 4,
    section: "4.2 Integrations",
    text: `Pre-built connectors: SRM Hospitals' ticketing desk (REST), the order management system (REST, read-only), the carrier tracking feed (webhook) and the billing ledger (nightly export). Custom connectors are delivered during implementation.`,
    kind: "list",
  },
  {
    id: "chk_04_03",
    page: 4,
    section: "4.3 APIs",
    text: `All platform functions are exposed through a documented REST API with OAuth 2.0 client credentials. Default rate limit is 50 requests per second per tenant; higher limits are available on request.`,
    entities: ["OAuth 2.0", "50 rps"],
  },
  {
    id: "chk_04_04",
    page: 4,
    section: "4.4 Model operations",
    text: `Answer quality is monitored weekly against a held-out set of SRM Hospitals tickets. Model and prompt changes are versioned and can be rolled back within one business day.`,
  },
  // 5 — Security
  {
    id: "chk_05_01",
    page: 5,
    section: "5.1 Access control",
    text: `Single sign-on via SAML 2.0 is included for all agent and admin users. Role-based access control limits which customer fields each role can view; all admin actions are written to an audit log.`,
    entities: ["SAML 2.0 SSO", "RBAC", "audit log"],
  },
  {
    id: "chk_05_02",
    page: 5,
    section: "5.2 Data protection",
    text: `Data is encrypted in transit (TLS 1.2+) and at rest (AES-256). Customer data is processed in secure cloud infrastructure and is not used to train models shared with other customers.`,
    entities: ["TLS 1.2+", "AES-256"],
  },
  {
    id: "chk_05_03",
    page: 5,
    section: "5.3 Certifications",
    text: `${SELLER} holds ISO/IEC 27001 certification and completes an annual third-party penetration test; the latest summary report is available under NDA.`,
    entities: ["ISO/IEC 27001"],
  },
  // 6 — Implementation
  {
    id: "chk_06_01",
    page: 6,
    section: "6.1 Timeline",
    text: `Implementation runs for ${OPS.implementationWeeks} weeks from kickoff: discovery (weeks 1–2), connector build and knowledge-base curation (weeks 3–5), pilot with 10 agents on web chat (weeks 6–8), and phased rollout to all channels (weeks 9–10).`,
    entities: [`${OPS.implementationWeeks} weeks`, "pilot: 10 agents"],
    kind: "list",
  },
  {
    id: "chk_06_02",
    page: 6,
    section: "6.2 SRM Hospitals responsibilities",
    text: `SRM Hospitals provides a project owner, API access to the systems listed in section 4.2, two subject-matter experts for knowledge-base review (about 6 hours a week each) and agent availability for pilot training.`,
  },
  {
    id: "chk_06_03",
    page: 6,
    section: "6.3 Training and change management",
    text: `ZenoHosp delivers two train-the-trainer sessions and self-paced material. Ongoing change management within SRM Hospitals' support teams remains SRM Hospitals' responsibility.`,
  },
  {
    id: "chk_06_04",
    page: 6,
    section: "6.4 Go-live criteria",
    text: `Go-live proceeds when the pilot reaches an answer accuracy of at least 92% on the agreed test set and SRM Hospitals' project owner signs off.`,
    entities: ["≥92% accuracy"],
  },
  // 7 — Commercials
  {
    id: "chk_07_01",
    page: 7,
    section: "7.1 Licence and seats",
    text: `Platform licence: ${inr(MONEY.platformLicencePerYear)} per year, billed annually in advance. Agent-assist seats: ${inr(MONEY.seatPerAgentPerMonth)} per agent per month; the proposal assumes ${MONEY.agentSeats} seats (${inr(SEATS_PER_YEAR)} per year).`,
    entities: [inr(MONEY.platformLicencePerYear), inr(MONEY.seatPerAgentPerMonth), `${MONEY.agentSeats} seats`],
  },
  {
    id: "chk_07_02",
    page: 7,
    section: "7.2 Implementation fee",
    text: `Implementation: ${inr(MONEY.implementationOneTime)} one-time, covering discovery, the four standard connectors, knowledge-base setup and pilot support.`,
    entities: [inr(MONEY.implementationOneTime)],
  },
  {
    id: "chk_07_03",
    page: 7,
    section: "7.3 Usage",
    text: `The licence includes standard usage of the AI assistant. Usage materially above standard levels may be subject to additional charges, which will be agreed with SRM Hospitals in good faith based on the observed usage profile during the first contract year.`,
  },
  {
    id: "chk_07_04",
    page: 7,
    section: "7.4 Rate card",
    kind: "table",
    text: `Item | Unit | Price | Billing — Platform licence | per year | ${inr(MONEY.platformLicencePerYear)} | annual in advance — Agent seat | per agent per month | ${inr(MONEY.seatPerAgentPerMonth)} | annual in advance — Implementation | one-time | ${inr(MONEY.implementationOneTime)} | 50% on signing, 50% at go-live — Additional usage | per usage block | on request | quarterly in arrears. All prices exclude GST (${pct(MONEY.gstRate)}).`,
  },
  // 8 — SLA
  {
    id: "chk_08_01",
    page: 8,
    section: "8.1 Availability",
    text: `Platform availability target: ${OPS.uptime} monthly, excluding scheduled maintenance notified 72 hours in advance. Service credits of 5% of the monthly licence apply per 0.1% below target, capped at 20%.`,
    entities: [OPS.uptime, "5% credits, cap 20%"],
  },
  {
    id: "chk_08_02",
    page: 8,
    section: "8.2 Support",
    text: `Support is included: P1 incidents receive a response within ${OPS.p1ResponseHours} hour, 24×7; P2 within ${OPS.p2ResponseHours} business hours; P3 next business day. A named customer success manager meets SRM Hospitals monthly.`,
    entities: [`P1 ${OPS.p1ResponseHours}h`, `P2 ${OPS.p2ResponseHours}h`],
  },
  {
    id: "chk_08_03",
    page: 8,
    section: "8.3 Go-live support",
    text: `ZenoHosp provides enhanced go-live support for an initial period after launch, including daily check-ins with the support operations lead.`,
  },
  // 9 — ROI
  {
    id: "chk_09_01",
    page: 9,
    section: "9.1 Business impact",
    text: `Customers typically see up to ${pct(OPS.claimedCostReduction)} reduction in support costs once the assistant reaches steady state, alongside faster responses and higher satisfaction.`,
    entities: [pct(OPS.claimedCostReduction)],
  },
  {
    id: "chk_09_02",
    page: 9,
    section: "9.2 Operational metrics",
    text: `We expect the containment rate to exceed 30% within three months of go-live and first-response time on chat to fall below one minute.`,
    entities: ["containment > 30%", "FRT < 1 min"],
  },
  {
    id: "chk_09_03",
    page: 9,
    section: "9.3 Peak season",
    text: `Automated handling of tier-1 queries reduces the need for temporary peak-season agents, although the exact saving depends on SRM Hospitals' staffing model.`,
  },
  // 10 — Case
  {
    id: "chk_10_01",
    page: 10,
    section: "10.1 Reference deployment",
    text: `A regional parcel carrier (name withheld) deployed ZenoHosp across chat and email in 2025. Within six months the assistant handled ${pct(OPS.referenceDeflection)} of incoming queries end to end.`,
    entities: [pct(OPS.referenceDeflection)],
  },
  {
    id: "chk_10_02",
    page: 10,
    section: "10.2 Results",
    text: `CSAT rose from ${OPS.referenceCsatBefore} to ${OPS.referenceCsatAfter} and median chat first-response time fell from 9 minutes to 40 seconds. The customer did not reduce headcount; agents moved to proactive exception handling.`,
    entities: [`CSAT ${OPS.referenceCsatBefore} → ${OPS.referenceCsatAfter}`],
  },
  // 11 — Terms
  {
    id: "chk_11_01",
    page: 11,
    section: "11.1 Term and renewal",
    text: `Initial term: 24 months from the effective date, renewing annually unless either party gives 60 days' written notice. Licence and seat prices are fixed for the initial term.`,
    entities: ["24 months", "60 days' notice", "price lock"],
  },
  {
    id: "chk_11_02",
    page: 11,
    section: "11.2 Liability",
    text: `Except for breaches of confidentiality or data-protection obligations, each party's aggregate liability arising out of or in connection with this agreement, whether in contract, tort (including negligence) or otherwise, shall not exceed the fees paid or payable by SRM Hospitals in the twelve (12) months immediately preceding the event giving rise to the claim, and neither party shall be liable for any indirect, incidental, special or consequential loss, including loss of profit, revenue or goodwill.`,
    entities: ["12-month fee cap"],
  },
  {
    id: "chk_11_03",
    page: 11,
    section: "11.3 Termination",
    text: `Either party may terminate for material breach not remedied within 30 days. On termination ZenoHosp returns or deletes SRM Hospitals data within 30 days and provides a full export on request.`,
    entities: ["30-day cure", "30-day deletion"],
  },
  {
    id: "chk_11_04",
    page: 11,
    section: "11.4 Validity",
    text: `This proposal and its pricing are valid until 31 January 2027.`,
    entities: ["valid to 31 Jan 2027"],
  },
  // 12 — Next steps
  {
    id: "chk_12_01",
    page: 12,
    section: "12.1 Next steps",
    text: `Proposed next steps: a technical deep-dive with SRM Hospitals' CTO office, a commercial review with finance and procurement, and contract signature to allow kickoff on 11 January 2027.`,
    entities: ["kickoff 11 Jan 2027"],
    kind: "list",
  },
  {
    id: "chk_12_02",
    page: 12,
    section: "12.2 Contacts",
    text: `${SELLER} contact: ${AUTHOR.name}, ${AUTHOR.title}. Questions on this proposal can be raised directly in the interactive version.`,
  },
];

/** Author-supplied clarifications added after v1 reader feedback; used by brochure v2. */
const ADDENDUM: ChunkSeed[] = [
  {
    id: "chk_ad_01",
    page: 13,
    section: "A.1 Usage definition",
    text: `"Standard usage" means up to ${num(MONEY.includedConversationsPerMonth)} AI-handled conversations per month, pooled across channels. Conversations above this are billed at ${inr(MONEY.overagePerConversation)} each, quarterly in arrears, with an alert at 80% of the monthly allowance.`,
    entities: [`${num(MONEY.includedConversationsPerMonth)} conversations/month`, `${inr(MONEY.overagePerConversation)}/conversation`],
  },
  {
    id: "chk_ad_02",
    page: 13,
    section: "A.2 Payback model",
    text: `Payback model (assumptions supplied by SRM Hospitals finance): avoiding ${MONEY.avoidedHires} planned peak-season hires at a loaded cost of ${inr(MONEY.loadedCostPerAgentPerYear)} each saves ${inr(ANNUAL_SAVINGS_V2)} a year. Against a Year-1 cost of ${inr(YEAR1_TOTAL)}, payback is about ${PAYBACK_MONTHS} months after go-live. No headcount reduction is assumed.`,
    entities: [inr(ANNUAL_SAVINGS_V2), inr(YEAR1_TOTAL), `${PAYBACK_MONTHS} months`],
  },
  {
    id: "chk_ad_03",
    page: 13,
    section: "A.3 Data residency",
    text: `All SRM Hospitals data, including conversation logs and embeddings, is stored and processed in data centres located in India (Mumbai primary, Hyderabad disaster recovery). No data leaves India without SRM Hospitals' written approval.`,
    entities: ["India-only residency"],
  },
  {
    id: "chk_ad_04",
    page: 13,
    section: "A.4 Hypercare and timeline",
    text: `The ${OPS.implementationWeeks}-week plan in section 6 is authoritative; the executive summary has been corrected. Go-live support ("hypercare") lasts ${OPS.hypercareWeeks} weeks after full rollout.`,
    entities: [`${OPS.implementationWeeks} weeks`, `${OPS.hypercareWeeks}-week hypercare`],
  },
];

function build(c: ChunkSeed, origin: SourceChunk["origin"]): SourceChunk {
  return {
    ...c,
    kind: c.kind ?? "paragraph",
    origin: c.origin ?? origin,
    sectionId: c.page === 13 ? "sec_addendum" : sectionId(c.page),
  };
}

export const SOURCE_CHUNKS: SourceChunk[] = [...RAW.map((c) => build(c, "source")), ...ADDENDUM.map((c) => build(c, "author_addendum"))];

export const CHUNKS_BY_ID: Record<string, SourceChunk> = Object.fromEntries(SOURCE_CHUNKS.map((c) => [c.id, c]));

const sections: SourceSection[] = [
  ...SECTION_TITLES.map(([n, title]) => ({
    id: sectionId(n),
    number: String(n),
    title,
    page: n,
    chunkIds: RAW.filter((c) => c.page === n).map((c) => c.id),
  })),
  { id: "sec_addendum", number: "A", title: "Addendum — author clarifications", page: 13, chunkIds: ADDENDUM.map((c) => c.id) },
];

const pages: SourcePage[] = [
  ...SECTION_TITLES.map(([n, title]) => ({ number: n, title, sectionId: sectionId(n) })),
  { number: 13, title: "Addendum (added 8 Dec)", sectionId: "sec_addendum" },
];

export const SOURCE_DOCUMENT: SourceDocument = {
  id: DOC_ID,
  title: PROPOSAL_TITLE,
  filename: "SRM_Hospitals_ZenoHosp_Proposal_v3.pdf",
  mimeType: "application/pdf",
  sizeBytes: 2_480_000,
  pageCount: 12,
  origin: "upload",
  status: "analysed",
  uploadedAt: DATES.documentUploaded,
  analysedAt: DATES.documentAnalysed,
  uploadedBy: AUTHOR.name,
  detectedType: "Enterprise sales proposal",
  summary: `${SELLER} proposes an AI support-automation platform for ${BUYER}: automated answers for tier-1 shipment and billing queries, agent assist for complex cases, a ${OPS.implementationWeeks}-week rollout and an annual licence plus per-agent seats.`,
  pages,
  sections,
  chunkIds: SOURCE_CHUNKS.map((c) => c.id),
  keyFacts: [
    { label: "Platform licence", value: `${inr(MONEY.platformLicencePerYear)} / year`, chunkId: "chk_07_01" },
    { label: "Implementation", value: `${inr(MONEY.implementationOneTime)} one-time`, chunkId: "chk_07_02" },
    { label: "Agent seats", value: `${MONEY.agentSeats} × ${inr(MONEY.seatPerAgentPerMonth)} / month`, chunkId: "chk_07_01" },
    { label: "Year-1 cost (derived)", value: `${inr(YEAR1_TOTAL)} + GST`, chunkId: "chk_07_04" },
    { label: "Implementation time", value: `${OPS.implementationWeeks} weeks`, chunkId: "chk_06_01" },
    { label: "Availability", value: `${OPS.uptime} monthly`, chunkId: "chk_08_01" },
    { label: "P1 response", value: `${OPS.p1ResponseHours} hour, 24×7`, chunkId: "chk_08_02" },
    { label: "Initial term", value: "24 months", chunkId: "chk_11_01" },
    { label: "Quote valid until", value: "31 Jan 2027", chunkId: "chk_11_04" },
  ],
};

/** Chunks belonging to a source page, in order. */
export function chunksOnPage(page: number): SourceChunk[] {
  return SOURCE_CHUNKS.filter((c) => c.page === page);
}
