import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { DemoDataBadge } from "./DemoDataBadge";

export interface StatDelta {
  /** Display text, e.g. "−3" or "+12%". */
  value: string;
  direction: "up" | "down";
  /** Whether this direction is good (green) or bad (accent). */
  good: boolean;
  /** e.g. "vs v1" */
  label?: string;
}

/** A KPI tile. Pass `demo` for simulated numbers (renders <DemoDataBadge/>). */
export function StatTile({
  label,
  value,
  unit,
  hint,
  delta,
  demo,
  icon,
  tone,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  unit?: React.ReactNode;
  hint?: React.ReactNode;
  delta?: StatDelta;
  demo?: boolean;
  icon?: React.ReactNode;
  /** Colour the value: "good" (emerald) or "bad" (accent ink). Use sparingly. */
  tone?: "good" | "bad";
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-xl border border-lx-line bg-white p-4", className)}>
      <div className="flex flex-wrap-reverse items-center justify-between gap-x-2 gap-y-1">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-lx-muted">
          {icon && <span className="text-lx-muted [&_svg]:size-3.5">{icon}</span>}
          {label}
        </span>
        {demo && <DemoDataBadge />}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className={cn("text-2xl font-semibold tabular-nums tracking-[-0.02em]", tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-lx-accent-ink" : "text-lx-ink")}>{value}</span>
        {unit && <span className="text-sm text-lx-muted">{unit}</span>}
      </div>
      {(delta || hint) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {delta && (
            <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", delta.good ? "text-emerald-700" : "text-lx-accent-ink")}>
              {delta.direction === "up" ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
              {delta.value}
              {delta.label && <span className="font-normal text-lx-muted">{delta.label}</span>}
            </span>
          )}
          {hint && <span className="text-lx-muted">{hint}</span>}
        </div>
      )}
    </div>
  );
}
