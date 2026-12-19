import type { ReaderBackend } from "@/lib/api";
import type { ChatRequest, ChatStreamEvent, Citation } from "@/lib/types";
import { demoBrochure, demoCitations } from "./demo-brochure";

interface CannedAnswer {
  match: RegExp;
  text: string;
  chunks: string[];
  grounded?: boolean;
  unsupported?: boolean;
}

const ANSWERS: CannedAnswer[] = [
  {
    match: /implement|setup|onboard|integrat/i,
    text: "No. Implementation is billed separately as a one-time fee of ₹4,50,000 (excl. GST). It is invoiced 40% on signing, 30% on pilot sign-off and 30% on full rollout.",
    chunks: ["chk_010", "chk_021"],
  },
  {
    match: /gst|tax|total|year.?1|first year/i,
    text: "Year-1 cost with premium support is ₹32,10,000 before GST: ₹24,00,000 subscription, ₹4,50,000 implementation and ₹3,60,000 premium support. All prices exclude 18% GST.",
    chunks: ["chk_010", "chk_011"],
  },
  {
    match: /support|sla|response/i,
    text: "Premium support is optional. It costs ₹3,60,000 per year and gives 24×7 coverage with a two-hour response time.",
    chunks: ["chk_011"],
  },
  {
    match: /lock|increase|uplift|valid|term|36/i,
    text: "The subscription price is fixed for 36 months if the agreement is signed on or before 31 March 2027.",
    chunks: ["chk_012"],
  },
  {
    match: /saving|roi|payback|return/i,
    text: "The proposal projects ₹1.8 crore in annual savings, based on pilot stores that cut stock-outs by 18% and markdowns by 9%.",
    chunks: ["chk_003"],
  },
  {
    match: /how long|timeline|week|rollout|when/i,
    text: "Rollout takes ten weeks: discovery in weeks 1–2, a 12-store pilot by week 6, and all 142 stores live by week 10.",
    chunks: ["chk_020"],
  },
  {
    match: /data|secur|privacy|host|india/i,
    text: "Meridian's data is hosted in the Mumbai region and is not used to train shared models.",
    chunks: ["chk_022"],
  },
];

const FALLBACK: CannedAnswer = {
  match: /.*/,
  text: "The proposal doesn't say. I can send this question to the author so they can answer it directly.",
  chunks: [],
  grounded: false,
  unsupported: true,
};

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function blockText(req: ChatRequest): string {
  const block = demoBrochure.pages.flatMap((p) => p.blocks).find((b) => b.id === req.block_id);
  return block ? JSON.stringify(block.content) : "";
}

let seq = 0;

/** In-browser mock of the reader API, so /demo works without the backend. */
export function createMockReaderBackend(opts: { tokenDelayMs?: number } = {}): ReaderBackend {
  const delay = opts.tokenDelayMs ?? 28;
  return {
    async createSession() {
      return { session_id: `demo_session_${Date.now().toString(36)}` };
    },
    async *chat(req, signal): AsyncGenerator<ChatStreamEvent> {
      seq += 1;
      const conversation_id = req.conversation_id ?? `demo_conv_${Date.now().toString(36)}`;
      yield { event: "meta", data: { conversation_id, message_id: `demo_msg_${seq}` } };

      const haystack = `${req.question} ${req.selected_text ?? ""}`;
      const answer =
        ANSWERS.find((a) => a.match.test(req.question)) ??
        ANSWERS.find((a) => a.match.test(haystack + blockText(req))) ??
        FALLBACK;

      await sleep(250, signal);
      for (const word of answer.text.split(/(\s+)/)) {
        if (!word) continue;
        await sleep(delay, signal);
        yield { event: "token", data: { text: word } };
      }
      const items: Citation[] = answer.chunks.map((id) => demoCitations[id]).filter((c): c is Citation => !!c);
      if (items.length) yield { event: "citations", data: { items } };
      yield { event: "done", data: { grounded: answer.grounded ?? true, unsupported: answer.unsupported ?? false } };
    },
    async feedback() {},
    async events() {},
  };
}
