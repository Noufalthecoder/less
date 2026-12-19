/**
 * Reader fixture for /b/northwind (and /demo): the seed brochure as a `ShareResponse` plus a
 * `ReaderBackend` that answers from the seed (or the live FastAPI backend when
 * NEXT_PUBLIC_DEMO_LIVE=1) and records every question/feedback into the sim store, so live
 * questions appear in Analytics during the pitch.
 *
 *   const share = getSimShare("northwind");              // null for unknown tokens
 *   const backend = createSimReaderBackend({ share });   // pass both to <ReaderExperience/>
 */
import { streamChat, type ReaderBackend } from "@/lib/api";
import { blockPlainText, pagePlainText } from "@/lib/block-text";
import type { Brochure, ChatRequest, ChatStreamEvent, ShareResponse } from "@/lib/types";
import { DEFAULT_LANGUAGES } from "@/lib/types";
import {
  ANNUAL_SAVINGS_V2,
  BROCHURE_ID,
  BROCHURE_V1,
  BROCHURE_V2,
  CHUNKS_BY_ID,
  MONEY,
  OPS,
  PAYBACK_MONTHS,
  ROLE_IDS,
  ROLE_LABEL,
  SHARE_TOKEN,
  YEAR1_TOTAL,
  citationsFor,
  inr,
  num,
  pct,
  roleFromLabel,
  toReaderBrochure,
} from "./seed";
import { ensureSimHydrated, useSimStore } from "./store";
import type { BrochureVersion } from "./types";

export const SIM_DEMO_LIVE = process.env.NEXT_PUBLIC_DEMO_LIVE === "1";

export const SIM_PRIORITIES = ["ROI", "Cost", "Security", "Customer value", "Technical feasibility", "Implementation time"];

/** Share response for a given brochure version (defaults to the seed's live v2). */
export function buildSimShare(version: BrochureVersion = BROCHURE_V2): ShareResponse {
  return {
    brochure: toReaderBrochure(version),
    roles: [...ROLE_IDS.map((r) => ROLE_LABEL[r]), "Other"],
    priorities: SIM_PRIORITIES,
    languages: DEFAULT_LANGUAGES,
  };
}

/** The seed share for /b/northwind (v2). */
export const northwindShare: ShareResponse = buildSimShare(BROCHURE_V2);
export const northwindShareV1: ShareResponse = buildSimShare(BROCHURE_V1);

/** Returns the simulated share for a token, or null if the token is not simulated. */
export function getSimShare(token: string, version?: BrochureVersion): ShareResponse | null {
  if (token !== SHARE_TOKEN && token !== "demo") return null;
  return version ? buildSimShare(version) : northwindShare;
}

export const isSimToken = (token: string) => token === SHARE_TOKEN || token === "demo";

// ------------------------------------------------------------------ canned answers (v2 facts)

interface Canned {
  match: RegExp;
  text: string;
  chunks: string[];
  unsupported?: boolean;
}

const CANNED: Canned[] = [
  { match: /implementation|setup fee|one-?time/i, text: `No. Implementation is a separate one-time fee of ${inr(MONEY.implementationOneTime)}, invoiced 50% on signing and 50% at go-live.`, chunks: ["chk_07_02", "chk_07_04"] },
  { match: /standard usage|included|overage|exceed|conversations/i, text: `The licence includes up to ${num(MONEY.includedConversationsPerMonth)} AI-handled conversations per month, pooled across channels. Above that, each conversation costs ${inr(MONEY.overagePerConversation)}, billed quarterly; you are alerted at 80% of the allowance.`, chunks: ["chk_ad_01"] },
  { match: /gst|tax/i, text: `All prices exclude GST at ${pct(MONEY.gstRate)}.`, chunks: ["chk_07_04"] },
  { match: /total|year.?1|first.?year|cost|price|how much/i, text: `Year-1 cost is ${inr(YEAR1_TOTAL)} before GST: platform licence ${inr(MONEY.platformLicencePerYear)}, ${MONEY.agentSeats} agent seats at ${inr(MONEY.seatPerAgentPerMonth)} per month, and ${inr(MONEY.implementationOneTime)} implementation.`, chunks: ["chk_07_01", "chk_07_02"] },
  { match: /payback|roi|return|saving/i, text: `About ${PAYBACK_MONTHS} months after go-live. The model assumes ${MONEY.avoidedHires} avoided peak-season hires (${inr(ANNUAL_SAVINGS_V2)} a year) against the Year-1 cost of ${inr(YEAR1_TOTAL)}. No headcount reduction is assumed.`, chunks: ["chk_ad_02"] },
  { match: /residen|where.*(data|stored)|india|region|embedding/i, text: "All Northwind data, including conversation logs and embeddings, is stored and processed in India — Mumbai primary, Hyderabad for disaster recovery.", chunks: ["chk_ad_03"] },
  { match: /sso|saml|access|audit/i, text: "SAML 2.0 single sign-on is included for all agent and admin users, with role-based access control and an audit log of admin actions.", chunks: ["chk_05_01"] },
  { match: /encrypt|secur|iso|pen.?test/i, text: "Data is encrypted in transit (TLS 1.2+) and at rest (AES-256). Lumen is ISO/IEC 27001 certified and runs an annual third-party penetration test.", chunks: ["chk_05_02", "chk_05_03"] },
  { match: /api|rate limit|oauth|integrat|connector/i, text: "Connectors cover the ticketing desk (REST), order management (REST, read-only), carrier tracking (webhook) and the billing ledger (nightly export). The API uses OAuth 2.0 client credentials with a default limit of 50 requests per second.", chunks: ["chk_04_02", "chk_04_03"] },
  { match: /how long|timeline|weeks|go.?live|when/i, text: `${OPS.implementationWeeks} weeks from kickoff: discovery, build, a 10-agent pilot in weeks 6–8, and all channels by week 10. Hypercare continues for ${OPS.hypercareWeeks} weeks after rollout.`, chunks: ["chk_06_01", "chk_ad_04"] },
  { match: /sla|uptime|availability|support|incident/i, text: `Availability target is ${OPS.uptime} monthly. P1 incidents get a response within ${OPS.p1ResponseHours} hour, 24×7; P2 within ${OPS.p2ResponseHours} business hours.`, chunks: ["chk_08_01", "chk_08_02"] },
  { match: /language|malayalam|hindi|tamil|channel/i, text: `At launch: web chat, email and messaging, in ${OPS.languages.join(", ")}. Voice (IVR) is planned for the second half of 2027.`, chunks: ["chk_03_03"] },
  { match: /liabil|cap|indemn/i, text: "Liability is capped at the fees paid in the previous 12 months. Breaches of confidentiality or data-protection obligations are excluded from the cap.", chunks: ["chk_11_02"] },
  { match: /term|renew|terminat|notice|valid/i, text: "Initial term is 24 months, then annual renewal with 60 days' notice. Prices are fixed for the initial term. The proposal is valid until 31 January 2027.", chunks: ["chk_11_01", "chk_11_04"] },
  { match: /csat|satisfaction|reference|case/i, text: `In the reference deployment, CSAT rose from ${OPS.referenceCsatBefore} to ${OPS.referenceCsatAfter} and the assistant handled ${pct(OPS.referenceDeflection)} of queries end to end within six months.`, chunks: ["chk_10_01", "chk_10_02"] },
];

const FALLBACK: Canned = {
  match: /.*/,
  text: "The proposal doesn't say. I can send this question to the author so they can answer it directly.",
  chunks: [],
  unsupported: true,
};

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
  });
}

/** Grounding for the live model: selected block (or page) text plus the source chunks it links to. */
export function simGroundingText(brochure: Brochure, req: ChatRequest): string {
  const page = brochure.pages.find((p) => p.id === req.page_id);
  const block = page?.blocks.find((b) => b.id === req.block_id);
  const base = block ? blockPlainText(block) : page ? pagePlainText(page) : "";
  const chunkIds = block ? block.source_chunk_ids : (page?.blocks.flatMap((b) => b.source_chunk_ids) ?? []);
  const sources = [...new Set(chunkIds)].map((id) => CHUNKS_BY_ID[id]).filter(Boolean).map((c) => `[${c!.section}] ${c!.text}`).join("\n");
  return [req.selected_text?.trim(), base, sources && `Source passages:\n${sources}`].filter(Boolean).join("\n\n");
}

let seq = 0;

/**
 * ReaderBackend for simulated shares. Records sessions' questions + feedback into the sim store.
 * `live` defaults to NEXT_PUBLIC_DEMO_LIVE; when true, chat streams from the FastAPI /chat endpoint.
 */
export function createSimReaderBackend(opts: { share?: ShareResponse; live?: boolean; tokenDelayMs?: number } = {}): ReaderBackend {
  const share = opts.share ?? northwindShare;
  const live = opts.live ?? SIM_DEMO_LIVE;
  const delay = opts.tokenDelayMs ?? 22;
  const sessions = new Map<string, { role: string | undefined; language: string }>();
  const messageToQuestion = new Map<string, string>();

  async function* canned(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatStreamEvent> {
    seq += 1;
    yield { event: "meta", data: { conversation_id: req.conversation_id ?? `sim_conv_${Date.now().toString(36)}`, message_id: `sim_msg_${Date.now().toString(36)}_${seq}` } };
    const a = CANNED.find((c) => c.match.test(req.question)) ?? FALLBACK;
    await sleep(300, signal);
    for (const w of a.text.split(/(\s+)/)) {
      if (!w) continue;
      await sleep(delay, signal);
      yield { event: "token", data: { text: w } };
    }
    const items = citationsFor(a.chunks);
    if (items.length) yield { event: "citations", data: { items } };
    yield { event: "done", data: { grounded: !a.unsupported, unsupported: !!a.unsupported } };
  }

  return {
    async createSession(body) {
      const id = `sim_ses_${Date.now().toString(36)}`;
      sessions.set(id, { role: body.role, language: body.language });
      return { session_id: id };
    },
    async *chat(req, signal) {
      const source = live ? streamChat({ ...req, selected_text: simGroundingText(share.brochure, req) }, signal) : canned(req, signal);
      let answer = "";
      let messageId = "";
      let chunkIds: string[] = [];
      let unsupported = false;
      for await (const ev of source) {
        if (ev.event === "meta") messageId = ev.data.message_id;
        if (ev.event === "token") answer += ev.data.text;
        if (ev.event === "citations") chunkIds = ev.data.items.map((c) => c.chunk_id);
        if (ev.event === "done") unsupported = ev.data.unsupported;
        yield ev;
      }
      const s = sessions.get(req.session_id);
      await ensureSimHydrated();
      const q = useSimStore.getState().recordQuestion({
        sessionId: req.session_id,
        brochureId: BROCHURE_ID,
        version: share.brochure.version,
        pageId: req.page_id,
        blockId: req.block_id ?? null,
        role: roleFromLabel(s?.role),
        channel: "text",
        language: req.language,
        text: req.question,
        answer: answer.trim(),
        citations: chunkIds.filter((id) => !!CHUNKS_BY_ID[id]),
        feedback: null,
        unresolved: unsupported,
      });
      if (messageId) messageToQuestion.set(messageId, q.id);
    },
    async feedback(body) {
      const qid = messageToQuestion.get(body.message_id);
      await ensureSimHydrated();
      if (qid) useSimStore.getState().setQuestionFeedback(qid, body.rating);
    },
    async events() {},
  };
}
