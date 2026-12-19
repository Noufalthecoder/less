"use client";

import { AlertTriangle, ArrowUp, Check, CornerDownLeft, Lock, MessageSquareText, Sparkles, Square, X } from "lucide-react";
import * as React from "react";
import { BLOCK_TYPE_LABEL } from "@/components/brochure/blocks";
import { blockLabel } from "@/components/reader/block-label";
import { type RewriteChecks, streamRewrite } from "@/lib/api";
import type { Block, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChecksBadges } from "./ChecksBadges";
import { InlineDiff } from "./DiffText";
import type { ChatSuggestion } from "./lib/brochure-meta";
import { wordDiff } from "./lib/diff";
import { applyEditableText, blockToEditableText, checksPassed, isRewritable } from "./lib/rewrite";
import { Btn } from "./ui";

export interface ChatAppliedEdit {
  pageId: string;
  block: Block;
  instruction: string;
  checksPassed: boolean;
}

type AssistantStatus = "streaming" | "done" | "error" | "applied" | "discarded";

type Message =
  | { id: string; kind: "user"; text: string; scope: string }
  | {
      id: string;
      kind: "assistant";
      status: AssistantStatus;
      instruction: string;
      pageId: string;
      pageTitle: string;
      blockId: string;
      blockType: Block["type"];
      before: string;
      text: string;
      checks?: RewriteChecks;
      ms?: number;
      error?: string;
      reviewed?: boolean;
    }
  | { id: string; kind: "note"; text: string; tone: "ok" | "muted" };

const PREFERRED: Block["type"][] = ["text", "list", "callout", "table", "metric", "heading"];

/** Block the chat edits: the selected one, else the page's lead text block. */
export function chatTarget(page: Page | undefined, selected: Block | null): { block: Block; scope: "block" | "page" } | null {
  if (selected && isRewritable(selected) && blockToEditableText(selected).trim()) return { block: selected, scope: "block" };
  if (!page) return null;
  for (const t of PREFERRED) {
    const b = page.blocks.find((x) => x.type === t && blockToEditableText(x).trim());
    if (b) return { block: b, scope: "page" };
  }
  return null;
}

let seq = 0;
/** Wall-clock ms (kept outside the component so the React Compiler doesn't treat it as render work). */
const clock = () => Date.now();
const mid = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * Chat edit (Studio right panel): a conversation scoped to the selected block, or to the page's lead
 * text when nothing is selected. Each message streams a rewrite from POST /api/v1/rewrite (local
 * qwen2.5), then shows a word diff and preservation checks. Nothing changes until the author applies.
 * If the API can't be reached, the panel says so — there is no offline fallback here.
 */
export function ChatEditPanel({
  page,
  selectedBlock,
  roleLabel,
  suggestions,
  canEdit,
  findBlock,
  onApply,
  onRequestUnlock,
  onFocusBlock,
}: {
  page: Page | undefined;
  selectedBlock: Block | null;
  /** Audience sent to the model (e.g. "CEO"). */
  roleLabel?: string;
  suggestions: ChatSuggestion[];
  canEdit: (b: Block) => boolean;
  /** Current version of a block (to detect edits made since the rewrite was requested). */
  findBlock: (pageId: string, blockId: string) => Block | undefined;
  onApply: (edit: ChatAppliedEdit) => void;
  onRequestUnlock: (b: Block) => void;
  onFocusBlock: (pageId: string, blockId: string) => void;
}) {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const abortRef = React.useRef<AbortController | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const target = chatTarget(page, selectedBlock);
  const busy = messages.some((m) => m.kind === "assistant" && m.status === "streaming");
  const locked = target ? !canEdit(target.block) : false;

  React.useEffect(() => () => abortRef.current?.abort(), []);
  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const patch = (id: string, p: Partial<Extract<Message, { kind: "assistant" }>>) =>
    setMessages((ms) => ms.map((m) => (m.id === id && m.kind === "assistant" ? { ...m, ...p } : m)));

  const send = async (raw: string) => {
    const instruction = raw.trim();
    if (!instruction || busy || !target || !page || locked) return;
    const block = target.block;
    const before = blockToEditableText(block);
    const scope = `${target.scope === "page" ? "Page" : "Block"} · ${page.title}`;
    const aId = mid();
    setInput("");
    setMessages((ms) => [
      ...ms.map((m) => (m.kind === "assistant" && m.status === "done" ? { ...m, status: "discarded" as const } : m)),
      { id: mid(), kind: "user", text: instruction, scope },
      {
        id: aId,
        kind: "assistant",
        status: "streaming",
        instruction,
        pageId: page.id,
        pageTitle: page.title,
        blockId: block.id,
        blockType: block.type,
        before,
        text: "",
      },
    ]);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const started = clock();
    let text = "";
    try {
      for await (const ev of streamRewrite({ text: before, instruction, role: roleLabel }, ctrl.signal)) {
        if (ctrl.signal.aborted) return;
        if (ev.event === "token") {
          text += ev.data.text;
          patch(aId, { text });
        } else if (ev.event === "done") {
          patch(aId, { status: "done", text: ev.data.text, checks: ev.data.checks, ms: clock() - started });
          return;
        } else if (ev.event === "error") {
          patch(aId, { status: "error", error: `The model returned an error: ${ev.data.message}. Nothing was changed.` });
          return;
        }
      }
      if (!ctrl.signal.aborted) patch(aId, { status: "error", error: "The stream ended before the rewrite finished. Nothing was changed." });
    } catch (e) {
      if (ctrl.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
      patch(aId, {
        status: "error",
        error: "Couldn’t reach the rewrite model (POST /api/v1/rewrite). Nothing was changed. Check that the API is running, then try again.",
      });
    }
  };

  const stop = () => {
    abortRef.current?.abort();
    setMessages((ms) => ms.map((m) => (m.kind === "assistant" && m.status === "streaming" ? { ...m, status: "error", error: "Stopped. Nothing was changed." } : m)));
  };

  const apply = (m: Extract<Message, { kind: "assistant" }>) => {
    const current = findBlock(m.pageId, m.blockId);
    if (!current) return patch(m.id, { status: "error", error: "That block no longer exists. Nothing was changed." });
    if (blockToEditableText(current) !== m.before)
      return patch(m.id, { status: "error", error: "The block changed after this suggestion was made. Ask again to rewrite the latest text." });
    const r = applyEditableText(current, m.text);
    if (!r.ok) return patch(m.id, { status: "error", error: r.reason });
    const passed = m.checks ? checksPassed(m.checks) : false;
    onApply({ pageId: m.pageId, block: r.block, instruction: m.instruction, checksPassed: passed });
    setMessages((ms) => [
      ...ms.map((x) => (x.id === m.id && x.kind === "assistant" ? { ...x, status: "applied" as const } : x)),
      {
        id: mid(),
        kind: "note",
        tone: "ok",
        text: `Applied to “${m.pageTitle}” · ${BLOCK_TYPE_LABEL[m.blockType].toLowerCase()}${passed ? "" : " (values reviewed by you)"}`,
      },
    ]);
  };

  const discard = (m: Extract<Message, { kind: "assistant" }>) => {
    patch(m.id, { status: "discarded" });
    setMessages((ms) => [...ms, { id: mid(), kind: "note", tone: "muted", text: "Discarded. The brochure is unchanged." }]);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* scope */}
      <div className="border-b border-lx-line px-4 py-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">Editing</p>
        {target && page ? (
          <button
            type="button"
            onClick={() => onFocusBlock(page.id, target.block.id)}
            className="mt-1 flex w-full items-start gap-2 rounded-md border border-lx-line bg-lx-canvas/60 px-2.5 py-1.5 text-left hover:border-[#e6d6b8]"
            title="Show on the canvas"
          >
            <span className="mt-px shrink-0 rounded bg-white px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-wider text-lx-muted ring-1 ring-lx-line">
              {target.scope === "page" ? "Page" : BLOCK_TYPE_LABEL[target.block.type]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium text-lx-ink">{page.title}</span>
              <span className="block truncate text-[11.5px] text-lx-muted">{blockLabel(target.block, 70)}</span>
            </span>
          </button>
        ) : (
          <p className="mt-1 text-[12.5px] text-lx-muted">This page has no text to rewrite.</p>
        )}
        {target?.scope === "page" && <p className="mt-1.5 text-[11.5px] text-lx-muted">Select a block on the canvas to edit it instead.</p>}
        {locked && target && (
          <div className="mt-2 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[12px] text-amber-900">
            <Lock className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">Locked block. Unlock it to edit with chat.</span>
            <Btn size="sm" variant="outline" onClick={() => onRequestUnlock(target.block)}>
              Unlock…
            </Btn>
          </div>
        )}
      </div>

      {/* conversation */}
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-lg border border-dashed border-[#e6d6b8] bg-lx-canvas/50 px-3.5 py-3">
            <div className="flex items-center gap-2">
              <MessageSquareText className="size-4 text-lx-accent-ink" aria-hidden />
              <p className="text-[13px] font-medium text-lx-ink">Ask for a change in plain words</p>
            </div>
            <p className="mt-1 text-[12.5px] leading-5 text-lx-muted">
              The local model rewrites the block above. You’ll see the change and the fact checks before anything is applied.
            </p>
          </div>
        )}

        {messages.map((m) => {
          if (m.kind === "user")
            return (
              <div key={m.id} className="flex flex-col items-end">
                <p className="max-w-[88%] rounded-2xl rounded-br-md bg-lx-ink px-3 py-2 text-[13px] leading-5 text-white">{m.text}</p>
                <span className="mt-1 text-[10.5px] text-lx-muted">{m.scope}</span>
              </div>
            );
          if (m.kind === "note")
            return (
              <p
                key={m.id}
                role="status"
                className={cn(
                  "flex items-center justify-center gap-1.5 text-center text-[11.5px]",
                  m.tone === "ok" ? "font-medium text-emerald-800" : "text-lx-muted",
                )}
              >
                {m.tone === "ok" && <Check className="size-3.5" aria-hidden />}
                {m.text}
              </p>
            );
          return <AssistantBubble key={m.id} m={m} onApply={() => apply(m)} onDiscard={() => discard(m)} onReview={(v) => patch(m.id, { reviewed: v })} />;
        })}
      </div>

      {/* composer */}
      <div className="border-t border-lx-line bg-white px-3 pb-3 pt-2.5">
        {suggestions.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Suggested prompts">
            {suggestions.map((s) => (
              <li key={s.label}>
                <button
                  type="button"
                  disabled={busy || !target || locked}
                  onClick={() => void send(s.instruction)}
                  title={s.instruction}
                  className="rounded-full border border-lx-line bg-white px-2.5 py-1 text-[11.5px] text-lx-ink transition-colors hover:border-[#e6d6b8] hover:bg-lx-canvas disabled:opacity-45"
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex items-end gap-2 rounded-lg border border-lx-line bg-white p-1.5 focus-within:border-[#e2cfa9] focus-within:ring-2 focus-within:ring-lx-accent-ink/15"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <label htmlFor="chat-edit-input" className="sr-only">
            Describe the change
          </label>
          <textarea
            id="chat-edit-input"
            ref={inputRef}
            rows={2}
            value={input}
            disabled={!target || locked}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            placeholder={target ? "e.g. Make this shorter for a CEO" : "Select a block to edit"}
            className="min-h-[40px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] leading-5 text-lx-ink placeholder:text-lx-muted/70 focus:outline-none disabled:opacity-50"
          />
          {busy ? (
            <Btn variant="outline" size="icon" onClick={stop} aria-label="Stop">
              <Square aria-hidden />
            </Btn>
          ) : (
            <Btn type="submit" variant="primary" size="icon" disabled={!input.trim() || !target || locked} aria-label="Send">
              <ArrowUp aria-hidden />
            </Btn>
          )}
        </form>
        <p className="mt-1.5 pr-28 text-[11px] text-lx-muted">qwen2.5 · local · facts checked</p>
      </div>
    </div>
  );
}

function AssistantBubble({
  m,
  onApply,
  onDiscard,
  onReview,
}: {
  m: Extract<Message, { kind: "assistant" }>;
  onApply: () => void;
  onDiscard: () => void;
  onReview: (v: boolean) => void;
}) {
  const segments = React.useMemo(() => (m.status === "streaming" ? [] : wordDiff(m.before, m.text)), [m.status, m.before, m.text]);
  const passed = m.checks ? checksPassed(m.checks) : false;
  return (
    <div className="flex gap-2">
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-lx-cream text-lx-accent-ink">
        <Sparkles className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        {m.status === "streaming" && (
          <p className="whitespace-pre-wrap rounded-2xl rounded-tl-md border border-lx-line bg-white px-3 py-2 text-[13px] leading-6 text-lx-ink">
            {m.text || <span className="text-lx-muted">Rewriting…</span>}
            <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-lx-ink/60" aria-hidden />
          </p>
        )}

        {m.status === "error" && (
          <div className="flex items-start gap-2 rounded-2xl rounded-tl-md border border-[#f5c2b8] bg-[#fff7f5] px-3 py-2 text-[12.5px] leading-5 text-[#7a2410]">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <p>{m.error}</p>
          </div>
        )}

        {(m.status === "done" || m.status === "applied" || m.status === "discarded") && (
          <>
            <div className={cn("rounded-2xl rounded-tl-md border border-lx-line bg-white", m.status === "discarded" && "opacity-55")}>
              <div className="flex items-center justify-between gap-2 border-b border-lx-line px-3 py-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-lx-muted">Proposed change</span>
                {m.ms !== undefined && <span className="text-[10.5px] tabular-nums text-lx-muted">qwen2.5 · {(m.ms / 1000).toFixed(1)}s</span>}
              </div>
              <InlineDiff segments={segments} className="px-3 py-2" />
            </div>
            {m.checks && m.status !== "discarded" && <ChecksBadges checks={m.checks} />}
            {m.status === "done" && (
              <>
                {!passed && (
                  <label className="flex items-start gap-2 text-[12px] leading-5 text-lx-ink">
                    <input type="checkbox" checked={!!m.reviewed} onChange={(e) => onReview(e.target.checked)} className="mt-0.5 size-3.5 accent-[#C23A14]" />
                    I’ve reviewed the flagged values and approve this change.
                  </label>
                )}
                <div className="flex flex-wrap gap-2">
                  <Btn variant="primary" size="sm" onClick={onApply} disabled={!passed && !m.reviewed}>
                    <CornerDownLeft aria-hidden /> Apply
                  </Btn>
                  <Btn variant="ghost" size="sm" onClick={onDiscard}>
                    <X aria-hidden /> Discard
                  </Btn>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
