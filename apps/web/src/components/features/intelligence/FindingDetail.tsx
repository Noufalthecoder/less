"use client";

import { ArrowLeft, Check, MessageSquareText, RotateCcw, Send, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { SeverityPill } from "@/components/sim/ui/Pills";
import { RoleChip } from "@/components/sim/ui/RoleChip";
import type { FindingStatus, FrictionFinding } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { CHUNKS_BY_ID, SOURCE_CHUNKS } from "./data";
import { BTN_PRIMARY, BTN_SECONDARY, FOCUS_RING } from "./DocHeader";
import { CATEGORY_META, TINT_STYLE } from "./meta";
import { RewriteCheck } from "./RewriteCheck";
import { Mono } from "./SourceSheet";
import { SourceRef } from "./SourceRef";

export function CategoryTag({ category, className }: { category: FrictionFinding["category"]; className?: string }) {
  const m = CATEGORY_META[category];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", TINT_STYLE[m.tint].chip, className)}>
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: TINT_STYLE[m.tint].dot }} />
      {m.label}
    </span>
  );
}

/** Finding detail with the "Suggested rewrite" before/after and the deterministic figure check. */
export function FindingDetail({
  docId,
  finding,
  number,
  status,
  studioHref,
  onStatus,
  onBack,
}: {
  docId: string;
  finding: FrictionFinding;
  number: number;
  status: FindingStatus;
  studioHref: string;
  onStatus: (s: FindingStatus) => void;
  onBack: () => void;
}) {
  const chunk = CHUNKS_BY_ID[finding.chunkId];
  const before = chunk?.text ?? finding.excerpt;
  // Keyed by finding id from the parent, so this resets per finding.
  const [after, setAfter] = useState(finding.suggestedRewrite ?? "");
  const [drafting, setDrafting] = useState(!!finding.suggestedRewrite);
  const resolvedInSeed = finding.resolvedInVersion != null;

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-lx-line px-4 py-2.5">
        <button type="button" onClick={onBack} className={cn("inline-flex items-center gap-1.5 rounded text-[12.5px] text-lx-muted hover:text-lx-ink", FOCUS_RING)}>
          <ArrowLeft className="size-3.5" aria-hidden /> All findings
        </button>
        <Mono>Finding {String(number).padStart(2, "0")}</Mono>
      </div>

      <div className="space-y-4 px-4 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryTag category={finding.category} />
            <SeverityPill severity={finding.severity} />
            {status !== "open" ? (
              <span className="rounded-full bg-lx-canvas px-2 py-0.5 text-[11px] font-medium text-lx-muted ring-1 ring-lx-line ring-inset">
                {status === "resolved" ? "Marked resolved" : "Dismissed"}
              </span>
            ) : resolvedInSeed ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Fixed in brochure v{finding.resolvedInVersion}</span>
            ) : null}
          </div>
          <h3 id="finding-title" className="mt-2.5 text-[16px] leading-snug font-semibold text-lx-ink">
            {finding.title}
          </h3>
          <blockquote className="mt-2.5 rounded-md border-l-2 border-lx-coral bg-lx-canvas/70 px-3 py-2 text-[12.5px] leading-relaxed text-lx-ink/85">
            “{finding.excerpt}”
            <span className="mt-1.5 block">
              <SourceRef docId={docId} chunkId={finding.chunkId} />
            </span>
          </blockquote>
        </div>

        <dl className="space-y-3 text-[13px] leading-relaxed">
          <div>
            <dt className="text-[10px] tracking-[0.08em] text-lx-muted uppercase">Why readers may stall</dt>
            <dd className="mt-1 text-lx-ink/85">{finding.explanation}</dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-[0.08em] text-lx-accent-ink uppercase">Recommended treatment</dt>
            <dd className="mt-1 text-lx-ink/85">{finding.treatment}</dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-[0.08em] text-lx-muted uppercase">Most affected</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1">
              {finding.roles.map((r) => (
                <RoleChip key={r} role={r} size="xs" />
              ))}
            </dd>
          </div>
        </dl>

        <section aria-labelledby="rw-h" className="border-t border-lx-line pt-4">
          <div className="flex items-center justify-between gap-2">
            <h4 id="rw-h" className="text-[13.5px] font-semibold text-lx-ink">
              Suggested rewrite
            </h4>
            {finding.suggestedRewrite && after !== finding.suggestedRewrite && (
              <button
                type="button"
                onClick={() => setAfter(finding.suggestedRewrite ?? "")}
                className={cn("inline-flex items-center gap-1 rounded text-[11.5px] text-lx-muted hover:text-lx-ink", FOCUS_RING)}
              >
                <RotateCcw className="size-3" aria-hidden /> Reset
              </button>
            )}
          </div>

          {!drafting ? (
            <div className="mt-2 rounded-lg border border-dashed border-lx-line bg-lx-canvas/50 p-3">
              <p className="text-[12.5px] leading-relaxed text-lx-muted">
                No rewrite proposed. The source does not contain the missing information, so Furrow AI will not invent it — ask the author, or draft wording
                yourself and check it below.
              </p>
              <button type="button" onClick={() => setDrafting(true)} className={cn(BTN_SECONDARY, "mt-2.5 h-8 text-[12px]")}>
                <MessageSquareText className="size-3.5" aria-hidden /> Draft a rewrite
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2.5">
              <div className="grid gap-2">
                <div>
                  <Mono>Before · source</Mono>
                  <p className="mt-1 rounded-md bg-lx-rose/40 p-2.5 text-[12.5px] leading-relaxed text-lx-ink/85">{before}</p>
                </div>
                <div>
                  <label htmlFor={`rw-${finding.id}`}>
                    <Mono>After · editable</Mono>
                  </label>
                  <textarea
                    id={`rw-${finding.id}`}
                    value={after}
                    onChange={(e) => setAfter(e.target.value)}
                    rows={4}
                    placeholder="Write a clearer version. Try changing a figure to see the check react."
                    className={cn(
                      "mt-1 block w-full resize-y rounded-md border border-lx-line bg-[#F6FBF7] p-2.5 text-[12.5px] leading-relaxed text-lx-ink placeholder:text-lx-muted/70",
                      FOCUS_RING,
                    )}
                  />
                </div>
              </div>
              <RewriteCheck before={before} after={after} sourceChunkId={finding.chunkId} chunks={SOURCE_CHUNKS} />
            </div>
          )}
        </section>

        <div className="flex flex-wrap gap-2 border-t border-lx-line pt-4">
          <Link href={studioHref} className={cn(BTN_PRIMARY, "flex-1 justify-center sm:flex-none")}>
            <Send className="size-3.5" aria-hidden /> Send to Studio
          </Link>
          {status === "open" ? (
            <>
              <button type="button" onClick={() => onStatus("resolved")} className={BTN_SECONDARY}>
                <Check className="size-3.5" aria-hidden /> Mark resolved
              </button>
              <button type="button" onClick={() => onStatus("dismissed")} className={cn(BTN_SECONDARY, "border-transparent bg-transparent")}>
                <X className="size-3.5" aria-hidden /> Dismiss
              </button>
            </>
          ) : (
            <button type="button" onClick={() => onStatus("open")} className={BTN_SECONDARY}>
              <RotateCcw className="size-3.5" aria-hidden /> Reopen
            </button>
          )}
        </div>
        <p className="text-[11px] leading-snug text-lx-muted">Changes are applied in Studio and require author approval before publishing. The original source is never modified.</p>
      </div>
    </div>
  );
}
