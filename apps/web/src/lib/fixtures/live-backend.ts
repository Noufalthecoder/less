import { streamChat, type ReaderBackend } from "@/lib/api";
import { blockPlainText, pagePlainText } from "@/lib/block-text";
import type { Brochure, ChatRequest } from "@/lib/types";

/** True when /demo should chat with the real API (set NEXT_PUBLIC_DEMO_LIVE=1). */
export const DEMO_LIVE = process.env.NEXT_PUBLIC_DEMO_LIVE === "1";

/**
 * Grounding context for the live backend: the reader's highlighted text plus the
 * selected block's plain text, or the whole current page when nothing is selected.
 */
export function groundingText(brochure: Brochure, req: ChatRequest): string {
  const page = brochure.pages.find((p) => p.id === req.page_id);
  const block = page?.blocks.find((b) => b.id === req.block_id);
  const base = block ? blockPlainText(block) : page ? pagePlainText(page) : "";
  const sel = req.selected_text?.trim();
  if (sel && !base.includes(sel)) return `${sel}\n\n${base}`.trim();
  return base || sel || "";
}

/**
 * Demo backend that streams real answers from POST /chat (qwen2.5 via Ollama).
 * Sessions, feedback and analytics stay local: those endpoints are paused for the MVP.
 */
export function createLiveDemoBackend(brochure: Brochure): ReaderBackend {
  return {
    async createSession() {
      return { session_id: `demo_live_${Date.now().toString(36)}` };
    },
    chat(req, signal) {
      return streamChat({ ...req, selected_text: groundingText(brochure, req) }, signal);
    },
    async feedback() {},
    async events() {},
  };
}
