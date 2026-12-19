"use client";

import { AlertTriangle, CheckCircle2, CircleDashed, MinusCircle, PlusCircle, RefreshCw } from "lucide-react";
import { useMemo } from "react";

import type { SourceChunk } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { compareFacts, extractFacts, type FactComparison, type FactStatus } from "./numberCheck";

const STATUS_UI: Record<FactStatus, { label: string; icon: typeof CheckCircle2; cls: string }> = {
  preserved: { label: "Preserved", icon: CheckCircle2, cls: "text-[#1F6B3A]" },
  reformatted: { label: "Reformatted", icon: RefreshCw, cls: "text-[#1F6B3A]" },
  changed: { label: "Changed", icon: AlertTriangle, cls: "text-[#B0241C]" },
  missing: { label: "Dropped", icon: MinusCircle, cls: "text-[#B0241C]" },
  added: { label: "New", icon: PlusCircle, cls: "text-[#9A4316]" },
};

/** Where else in the source a figure appears (so a "new" figure can be traced to e.g. the author addendum). */
export function traceFact(key: string, chunks: SourceChunk[], exclude: string): SourceChunk | undefined {
  return chunks.find((c) => c.id !== exclude && extractFacts(c.text).some((f) => f.key === key));
}

/**
 * Deterministic numbers / currency / dates check between a source passage and a rewrite.
 * Deliberately modest: it can't prove the meaning is unchanged, only that critical figures survived.
 */
export function RewriteCheck({
  before,
  after,
  sourceChunkId,
  chunks,
}: {
  before: string;
  after: string;
  sourceChunkId: string;
  chunks: SourceChunk[];
}) {
  const result = useMemo(() => compareFacts(before, after), [before, after]);
  const issues = result.counts.changed + result.counts.missing;
  const added = result.items.filter((i) => i.status === "added");
  const untraced = added.filter((i) => !traceFact(i.after!.key, chunks, sourceChunkId));
  const total = result.items.length;

  let verdict: { tone: "ok" | "warn" | "bad"; text: string };
  if (!after.trim()) verdict = { tone: "warn", text: "Write or paste a rewrite to check it." };
  else if (total === 0) verdict = { tone: "warn", text: "No figures in either version — review wording manually." };
  else if (issues > 0) verdict = { tone: "bad", text: `${issues} figure${issues > 1 ? "s" : ""} changed or dropped — fix before applying.` };
  else if (untraced.length > 0) verdict = { tone: "bad", text: `${untraced.length} new figure${untraced.length > 1 ? "s" : ""} not found anywhere in the source.` };
  else if (added.length > 0) verdict = { tone: "warn", text: "Figures preserved. New figures come from elsewhere in the source — confirm they belong here." };
  else verdict = { tone: "ok", text: "All figures, currencies and dates preserved." };

  return (
    <div className="rounded-lg border border-lx-line" aria-live="polite">
      <div
        className={cn(
          "flex items-start gap-2 rounded-t-lg px-3 py-2 text-[12.5px] font-medium",
          verdict.tone === "ok" && "bg-[#EAF4EC] text-[#1F6B3A]",
          verdict.tone === "warn" && "bg-lx-cream text-[#7A4A06]",
          verdict.tone === "bad" && "bg-lx-rose text-[#B0241C]",
        )}
      >
        {verdict.tone === "ok" ? (
          <CheckCircle2 className="mt-px size-4 shrink-0" aria-hidden />
        ) : verdict.tone === "bad" ? (
          <AlertTriangle className="mt-px size-4 shrink-0" aria-hidden />
        ) : (
          <CircleDashed className="mt-px size-4 shrink-0" aria-hidden />
        )}
        <span>{verdict.text}</span>
      </div>
      {total > 0 && (
        <ul className="divide-y divide-lx-line" aria-label="Figure check">
          {result.items.map((it, i) => (
            <FactRow key={i} item={it} chunks={chunks} sourceChunkId={sourceChunkId} />
          ))}
        </ul>
      )}
      <p className="border-t border-lx-line px-3 py-2 text-[11px] leading-snug text-lx-muted">
        Checks amounts (incl. ₹ / INR and lakh / crore), percentages, durations and dates by value. It cannot confirm the meaning is unchanged —
        commercial and legal wording still needs author review.
      </p>
    </div>
  );
}

function FactRow({ item, chunks, sourceChunkId }: { item: FactComparison; chunks: SourceChunk[]; sourceChunkId: string }) {
  const ui = STATUS_UI[item.status];
  const Icon = ui.icon;
  const trace = item.status === "added" && item.after ? traceFact(item.after.key, chunks, sourceChunkId) : undefined;
  return (
    <li className="grid grid-cols-[18px_1fr_auto] items-start gap-2 px-3 py-1.5 text-[12px]">
      <Icon className={cn("mt-0.5 size-3.5", ui.cls)} aria-hidden />
      <div className="min-w-0">
        <span className="font-medium text-lx-ink tabular-nums">
          {item.before && <span className={cn(item.status !== "preserved" && item.status !== "reformatted" && "line-through decoration-[#B0241C]/50")}>{item.before.raw}</span>}
          {item.before && item.after && item.status !== "preserved" && <span className="px-1 text-lx-muted">→</span>}
          {item.after && item.status !== "preserved" && <span>{item.after.raw}</span>}
        </span>
        {item.note && item.status !== "reformatted" && item.status !== "added" && <p className="text-[11px] text-lx-muted">{item.note}</p>}
        {item.status === "added" && (
          <p className="text-[11px] text-lx-muted">{trace ? `Not in this passage · found in ${trace.section}` : "Not found anywhere in the source"}</p>
        )}
      </div>
      <span className={cn("text-[10px] tracking-[0.06em] uppercase", ui.cls)}>{ui.label}</span>
    </li>
  );
}
