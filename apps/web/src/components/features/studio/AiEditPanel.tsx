"use client";

import { AlertTriangle, CornerDownLeft, Lock, RotateCcw, Sparkles, Square, WifiOff } from "lucide-react";
import * as React from "react";
import { BLOCK_TYPE_LABEL } from "@/components/brochure/blocks";
import type { Block } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChecksBadges } from "./ChecksBadges";
import { SideBySideDiff } from "./DiffText";
import { applyEditableText, blockToEditableText, checksPassed, isRewritable, PROMPT_SUGGESTIONS } from "./lib/rewrite";
import { Btn, Kbd, SectionLabel } from "./ui";
import { useRewrite } from "./useRewrite";

export interface AppliedRewrite {
  block: Block;
  instruction: string;
  offline: boolean;
  checksPassed: boolean;
}

export interface FindingContext {
  id: string;
  title: string;
  treatment: string;
  suggestedRewrite?: string;
  /** False when the flagged passage was already reworked and a related block was selected instead. */
  exact?: boolean;
  resolvedInVersion?: number;
}

const AUDIENCES = ["", "CEO", "CFO", "CTO", "Product Manager", "Procurement", "Operations"];

export function AiEditPanel({
  block,
  editable,
  lockReason,
  finding,
  onRequestUnlock,
  onApply,
}: {
  block: Block;
  /** False when the block is locked and the author hasn't unlocked it. */
  editable: boolean;
  lockReason?: string;
  finding?: FindingContext | null;
  onRequestUnlock: () => void;
  onApply: (r: AppliedRewrite) => void;
}) {
  const [instruction, setInstruction] = React.useState(finding?.treatment ?? "");
  const [audience, setAudience] = React.useState("");
  const [reviewed, setReviewed] = React.useState(false);
  const [applyError, setApplyError] = React.useState<string | null>(null);
  const { state, run, stop, reset } = useRewrite();
  const source = React.useMemo(() => blockToEditableText(block), [block]);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const rewritable = isRewritable(block) && source.trim().length > 0;
  const busy = state.status === "streaming";
  const canGenerate = editable && rewritable && instruction.trim().length > 0 && !busy;

  const generate = () => {
    if (!canGenerate) return;
    setReviewed(false);
    setApplyError(null);
    void run({ text: source, instruction: instruction.trim(), role: audience || undefined, offlineSuggestion: finding?.suggestedRewrite });
  };

  const apply = () => {
    if (state.status !== "done") return;
    const r = applyEditableText(block, state.text);
    if (!r.ok) return setApplyError(r.reason);
    onApply({ block: r.block, instruction: instruction.trim(), offline: state.offline, checksPassed: checksPassed(state.checks) });
    reset();
    setReviewed(false);
  };

  const passed = state.status === "done" && checksPassed(state.checks);
  const resultRef = React.useRef<HTMLDivElement>(null);
  const done = state.status === "done";
  React.useEffect(() => {
    if (done) resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [done]);

  return (
    <div className="space-y-4 p-4">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-lx-accent-ink" aria-hidden />
          <h2 className="text-[14px] font-semibold text-lx-ink">Prompt-based edit</h2>
        </div>
        <p className="mt-1 text-[12.5px] leading-5 text-lx-muted">
          Rewrites the selected {BLOCK_TYPE_LABEL[block.type].toLowerCase()} only. Numbers, currency, dates and commitments are checked after
          every rewrite; nothing changes until you apply it.
        </p>
      </div>

      {finding && (
        <div className="rounded-md border border-lx-line bg-lx-cream/50 px-3 py-2 text-[12.5px] leading-5">
          <p className="font-medium text-lx-ink">From Furrow AI: {finding.title}</p>
          <p className="text-lx-muted">
            {finding.exact === false
              ? `The flagged passage was reworked${finding.resolvedInVersion ? ` in v${finding.resolvedInVersion}` : ""}; the related block is selected.`
              : "Suggested treatment prefilled below."}
          </p>
        </div>
      )}

      {!editable && (
        <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-5 text-amber-900">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Locked block</p>
            <p>{lockReason ?? "Approved content"}. AI edits are disabled until the author unlocks it.</p>
            <Btn size="sm" variant="outline" className="mt-2" onClick={onRequestUnlock}>
              <Lock aria-hidden /> Unlock (author)…
            </Btn>
          </div>
        </div>
      )}

      {!rewritable && (
        <p className="rounded-md border border-lx-line bg-white px-3 py-2 text-[12.5px] text-lx-muted">
          {BLOCK_TYPE_LABEL[block.type]} blocks can&apos;t be rewritten as text. Use Properties to edit them.
        </p>
      )}

      <fieldset disabled={!editable || !rewritable} className="space-y-3 disabled:opacity-60">
        <div>
          <label htmlFor="ai-instruction" className="text-[12.5px] font-medium text-lx-ink">
            Instruction
          </label>
          <textarea
            id="ai-instruction"
            ref={inputRef}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                generate();
              }
            }}
            rows={3}
            placeholder="e.g. Reduce the text while preserving all commitments"
            className="mt-1 w-full resize-none rounded-md border border-lx-line bg-white px-3 py-2 text-[13px] leading-5 text-lx-ink placeholder:text-lx-muted/70 focus-visible:border-[#e2cfa9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
          />
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested instructions">
            {PROMPT_SUGGESTIONS.map((s) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => {
                    setInstruction(s.instruction);
                    inputRef.current?.focus();
                  }}
                  className="rounded-full border border-lx-line bg-white px-2.5 py-1 text-[11.5px] text-lx-ink transition-colors hover:border-[#e6d6b8] hover:bg-lx-canvas"
                  title={s.instruction}
                >
                  {s.label}
                  {s.note && <span className="ml-1 text-lx-muted">({s.note})</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="ai-audience" className="text-[12.5px] font-medium text-lx-ink">
              Audience <span className="font-normal text-lx-muted">(optional)</span>
            </label>
            <select
              id="ai-audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="mt-1 h-8 w-full rounded-md border border-lx-line bg-white px-2 text-[13px] text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
            >
              {AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {a || "Any reader"}
                </option>
              ))}
            </select>
          </div>
          {busy ? (
            <Btn variant="outline" onClick={stop}>
              <Square aria-hidden /> Stop
            </Btn>
          ) : (
            <Btn variant="primary" onClick={generate} disabled={!canGenerate}>
              <Sparkles aria-hidden /> Generate <Kbd>⌘↵</Kbd>
            </Btn>
          )}
        </div>
        <p className="text-[11.5px] text-lx-muted">Preserved: numbers · currency · dates · commitments</p>
      </fieldset>

      {/* ---------------------------------------------------------------- result */}
      <div aria-live="polite" className="space-y-3">
        {state.status === "streaming" && (
          <div className="space-y-2">
            <SectionLabel className="flex items-center gap-1.5">
              {state.offline ? "Offline sample" : "Generating"}
              <span className="inline-block size-1.5 animate-pulse rounded-full bg-lx-accent-ink" aria-hidden />
            </SectionLabel>
            <p className="min-h-16 whitespace-pre-wrap rounded-md border border-lx-line bg-white px-3 py-2 text-[13px] leading-6 text-lx-ink">
              {state.text}
              <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-lx-ink/60" aria-hidden />
            </p>
          </div>
        )}

        {state.status === "error" && (
          <div className="flex items-start gap-2 rounded-md border border-[#f5c2b8] bg-[#fff7f5] px-3 py-2 text-[12.5px] text-[#7a2410]">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <p>{state.message}</p>
          </div>
        )}

        {state.status === "done" && (
          <div ref={resultRef} className="scroll-mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionLabel>Preview · change summary</SectionLabel>
              {state.offline ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  <WifiOff className="size-3" aria-hidden /> Offline sample — model not reachable
                </span>
              ) : (
                <span className="text-[11px] text-lx-muted">qwen2.5 · local · {(state.ms / 1000).toFixed(1)}s</span>
              )}
            </div>
            <SideBySideDiff before={source} after={state.text} stacked />
            <ChecksBadges checks={state.checks} />
            {!passed && (
              <label className="flex items-start gap-2 text-[12.5px] leading-5 text-lx-ink">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                  className="mt-0.5 size-3.5 accent-[#C23A14]"
                />
                I&apos;ve reviewed the flagged values and approve this change as the author.
              </label>
            )}
            {applyError && <p className="text-[12.5px] text-[#9c2a12]">{applyError}</p>}
            <div className="flex flex-wrap gap-2">
              <Btn variant="accent" onClick={apply} disabled={!passed && !reviewed}>
                <CornerDownLeft aria-hidden /> Apply (author approval)
              </Btn>
              <Btn variant="outline" onClick={generate}>
                <RotateCcw aria-hidden /> Regenerate
              </Btn>
              <Btn variant="ghost" onClick={reset}>
                Discard
              </Btn>
            </div>
            <p className={cn("text-[11.5px] leading-4 text-lx-muted")}>
              Number-preserving checks don&apos;t guarantee the meaning is unchanged. Commercial and legal wording still needs human review.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
