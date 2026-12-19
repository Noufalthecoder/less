import * as React from "react";
import { cn } from "@/lib/utils";
import { type DiffSegment, wordDiff } from "./lib/diff";

const sepFor = (parts: DiffSegment[], i: number) =>
  i > 0 && !parts[i - 1]!.text.endsWith("\n") && !parts[i]!.text.startsWith("\n") ? " " : "";

export const DEL_CLS = "rounded-[3px] bg-[#fde3de] px-0.5 text-[#8e1d12] line-through decoration-[#d7261e]/60";
export const ADD_CLS = "rounded-[3px] bg-emerald-50 px-0.5 text-emerald-900 underline decoration-emerald-500/50 underline-offset-2";

function Side({ segments, side }: { segments: DiffSegment[]; side: "before" | "after" }) {
  const parts = segments.filter((s) => (side === "before" ? s.op !== "add" : s.op !== "del"));
  return (
    <>
      {parts.map((s, i) => {
        const sep = sepFor(parts, i);
        if (s.op === "same") return <React.Fragment key={i}>{sep + s.text}</React.Fragment>;
        return s.op === "del" ? (
          <React.Fragment key={i}>
            {sep}
            <del className={DEL_CLS}>
              <span className="sr-only">removed: </span>
              {s.text}
            </del>
          </React.Fragment>
        ) : (
          <React.Fragment key={i}>
            {sep}
            <ins className={cn(ADD_CLS, "no-underline")}>
              <span className="sr-only">added: </span>
              {s.text}
            </ins>
          </React.Fragment>
        );
      })}
    </>
  );
}

/** Two-column word-level diff: original (deletions struck) | proposed (insertions highlighted). */
export function SideBySideDiff({
  before,
  after,
  beforeLabel = "Original",
  afterLabel = "Proposed",
  className,
  stacked,
}: {
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
  className?: string;
  /** Force one column (narrow panels). */
  stacked?: boolean;
}) {
  const segments = React.useMemo(() => wordDiff(before, after), [before, after]);
  return (
    <div className={cn("grid gap-2", stacked ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2", className)}>
      {(["before", "after"] as const).map((side) => (
        <section key={side} aria-label={side === "before" ? beforeLabel : afterLabel} className="min-w-0 rounded-md border border-lx-line bg-white">
          <h4 className="border-b border-lx-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-lx-muted">
            {side === "before" ? beforeLabel : afterLabel}
          </h4>
          <p className="whitespace-pre-wrap break-words px-3 py-2 text-[13px] leading-6 text-lx-ink">
            <Side segments={segments} side={side} />
          </p>
        </section>
      ))}
    </div>
  );
}

/** Single-flow inline diff (used in version compare). */
export function InlineDiff({ segments, className }: { segments: DiffSegment[]; className?: string }) {
  return (
    <p className={cn("whitespace-pre-wrap break-words text-[13px] leading-6 text-lx-ink", className)}>
      {segments.map((s, i) => {
        const sep = sepFor(segments, i);
        if (s.op === "same") return <React.Fragment key={i}>{sep + s.text}</React.Fragment>;
        return (
          <React.Fragment key={i}>
            {sep}
            {s.op === "del" ? (
              <del className={DEL_CLS}>
                <span className="sr-only">removed: </span>
                {s.text}
              </del>
            ) : (
              <ins className={cn(ADD_CLS, "no-underline")}>
                <span className="sr-only">added: </span>
                {s.text}
              </ins>
            )}
          </React.Fragment>
        );
      })}
    </p>
  );
}
