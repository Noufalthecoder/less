"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, FileText, MessageSquareText, RotateCcw, Send, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { SeverityPill } from "@/components/sim/ui/Pills";
import { RoleChip } from "@/components/sim/ui/RoleChip";
import type { FindingStatus } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { BTN_PRIMARY, BTN_SECONDARY, FOCUS_RING } from "../intelligence/DocHeader";
import { RewriteCheck } from "../intelligence/RewriteCheck";
import { CATEGORY_SINGULAR, type FurrowDataset, type FurrowFinding } from "./model";

const Label = ({ children, accent }: { children: React.ReactNode; accent?: boolean }) => (
  <dt className={cn("text-[10px] font-medium tracking-[0.08em] uppercase", accent ? "text-lx-accent-ink" : "text-lx-muted")}>{children}</dt>
);

export function passageHref(docId: string, chunkId: string) {
  return `/app/documents/${encodeURIComponent(docId)}?chunk=${encodeURIComponent(chunkId)}`;
}

/** Side drawer (bottom sheet under 640px) with the full finding, rewrite check and decision buttons. */
export function FindingDrawer({
  dataset,
  finding,
  number,
  status,
  onStatus,
  onClose,
}: {
  dataset: FurrowDataset;
  finding: FurrowFinding | null;
  number: number;
  status: FindingStatus;
  onStatus: (s: FindingStatus) => void;
  onClose: () => void;
}) {
  return (
    <DialogPrimitive.Root open={!!finding} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lx-ink/20" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden bg-white shadow-[0_24px_80px_-24px_rgba(30,25,20,0.35)] focus:outline-none",
            "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl border-t border-lx-line",
            "sm:inset-x-auto sm:top-0 sm:right-0 sm:bottom-0 sm:max-h-none sm:w-[460px] sm:rounded-none sm:border-t-0 sm:border-l",
          )}
        >
          {finding && <Body key={finding.id} dataset={dataset} finding={finding} number={number} status={status} onStatus={onStatus} />}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Body({
  dataset,
  finding,
  number,
  status,
  onStatus,
}: {
  dataset: FurrowDataset;
  finding: FurrowFinding;
  number: number;
  status: FindingStatus;
  onStatus: (s: FindingStatus) => void;
}) {
  const before = dataset.chunkById[finding.chunkId]?.text ?? finding.excerpt;
  const [after, setAfter] = useState(finding.suggestedRewrite ?? "");
  const [drafting, setDrafting] = useState(!!finding.suggestedRewrite);
  const gap = finding.category === "gap";

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-lx-line px-5 py-3">
        <span className="flex items-center gap-2 text-[12px] text-lx-muted">
          <span className="font-mono tabular-nums">{String(number).padStart(2, "0")}</span>
          <span aria-hidden>·</span>
          {CATEGORY_SINGULAR[finding.category]}
        </span>
        <DialogPrimitive.Close className={cn("-mr-1.5 grid size-8 place-items-center rounded-lg text-lx-muted hover:bg-lx-canvas hover:text-lx-ink", FOCUS_RING)}>
          <X className="size-4" aria-hidden />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <SeverityPill severity={finding.severity} />
            {status !== "open" ? (
              <span className="rounded-full bg-lx-canvas px-2 py-0.5 text-[11px] font-medium text-lx-muted ring-1 ring-lx-line ring-inset">
                {status === "resolved" ? "Marked resolved" : "Dismissed"}
              </span>
            ) : finding.fixedInVersion != null ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Fixed in v{finding.fixedInVersion}</span>
            ) : (
              <span className="rounded-full bg-lx-canvas px-2 py-0.5 text-[11px] font-medium text-lx-muted ring-1 ring-lx-line ring-inset">Open</span>
            )}
          </div>
          <DialogPrimitive.Title className="mt-2.5 text-[17px] leading-snug font-semibold tracking-[-0.01em] text-lx-ink">{finding.title}</DialogPrimitive.Title>
          <figure className="mt-3 rounded-lg border-l-2 border-lx-coral bg-lx-canvas/80 px-3.5 py-2.5">
            <blockquote className="text-[13px] leading-relaxed text-lx-ink/90">“{finding.excerpt}”</blockquote>
            <figcaption className="mt-2">
              <Link
                href={passageHref(dataset.docId, finding.chunkId)}
                className={cn("inline-flex items-center gap-1 rounded-md border border-lx-line bg-white px-1.5 py-0.5 text-[11px] font-medium text-lx-muted hover:border-lx-coral hover:text-lx-ink", FOCUS_RING)}
              >
                <FileText className="size-3" aria-hidden />
                p. {finding.page} · {finding.section}
              </Link>
            </figcaption>
          </figure>
        </div>

        <dl className="space-y-4 text-[13px] leading-relaxed">
          <div>
            <Label>Why readers may stall</Label>
            <dd className="mt-1 text-lx-ink/85">{finding.explanation}</dd>
          </div>
          <div>
            <Label accent>Recommended treatment</Label>
            <dd className="mt-1 text-lx-ink/85">{finding.treatment}</dd>
          </div>
          <div>
            <Label>Affected stakeholders</Label>
            <dd className="mt-1.5 flex flex-wrap gap-1">
              {finding.roles.map((r) => (
                <RoleChip key={r.label} role={r.tint} label={r.label} size="xs" />
              ))}
            </dd>
          </div>
        </dl>

        <section aria-labelledby="fd-rw" className="border-t border-lx-line pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 id="fd-rw" className="text-[13.5px] font-semibold text-lx-ink">
              Suggested rewrite
            </h3>
            {finding.suggestedRewrite && after !== finding.suggestedRewrite && (
              <button type="button" onClick={() => setAfter(finding.suggestedRewrite ?? "")} className={cn("inline-flex items-center gap-1 rounded text-[11.5px] text-lx-muted hover:text-lx-ink", FOCUS_RING)}>
                <RotateCcw className="size-3" aria-hidden /> Reset
              </button>
            )}
          </div>
          {!drafting ? (
            <div className="mt-2 rounded-lg border border-dashed border-lx-line bg-lx-canvas/50 p-3">
              <p className="text-[12.5px] leading-relaxed text-lx-muted">
                {gap
                  ? "The source is silent here, so Furrow AI will not invent wording. Ask the author for the facts, or draft wording yourself and check it below."
                  : "No rewrite proposed: the fix needs information the source does not contain. Ask the author, or draft wording yourself and check it below."}
              </p>
              <button type="button" onClick={() => setDrafting(true)} className={cn(BTN_SECONDARY, "mt-2.5 h-8 text-[12px]")}>
                <MessageSquareText className="size-3.5" aria-hidden /> Draft a rewrite
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2.5">
              <div>
                <span className="text-[10px] font-medium tracking-[0.08em] text-lx-muted uppercase">Before · source</span>
                <p className="mt-1 rounded-md bg-lx-rose/40 p-2.5 text-[12.5px] leading-relaxed text-lx-ink/85">{before}</p>
              </div>
              <div>
                <label htmlFor={`fd-rw-${finding.id}`} className="text-[10px] font-medium tracking-[0.08em] text-lx-muted uppercase">
                  After · editable
                </label>
                <textarea
                  id={`fd-rw-${finding.id}`}
                  value={after}
                  onChange={(e) => setAfter(e.target.value)}
                  rows={4}
                  placeholder="Write a clearer version. Change a figure to see the check react."
                  className={cn("mt-1 block w-full resize-y rounded-md border border-lx-line bg-[#F6FBF7] p-2.5 text-[12.5px] leading-relaxed text-lx-ink placeholder:text-lx-muted/70", FOCUS_RING)}
                />
              </div>
              <RewriteCheck before={before} after={after} sourceChunkId={finding.chunkId} chunks={dataset.chunks} />
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-lx-line bg-lx-canvas/60 px-5 py-3">
        {status === "open" ? (
          <>
            <button type="button" onClick={() => onStatus("resolved")} className={BTN_PRIMARY}>
              <Check className="size-3.5" aria-hidden /> Mark resolved
            </button>
            <button type="button" onClick={() => onStatus("dismissed")} className={BTN_SECONDARY}>
              <X className="size-3.5" aria-hidden /> Dismiss
            </button>
          </>
        ) : (
          <button type="button" onClick={() => onStatus("open")} className={BTN_SECONDARY}>
            <RotateCcw className="size-3.5" aria-hidden /> Reopen
          </button>
        )}
        {dataset.studioHref && (
          <Link href={dataset.studioHref(finding.id)} className={cn(BTN_SECONDARY, "ml-auto border-transparent bg-transparent")}>
            <Send className="size-3.5" aria-hidden /> Open in Studio
          </Link>
        )}
      </div>
    </>
  );
}
