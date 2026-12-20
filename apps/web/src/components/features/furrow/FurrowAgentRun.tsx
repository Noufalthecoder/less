"use client";

import { Check, Loader2, ScanSearch } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { useReduceMotion } from "@/components/home/motion";
import { ZH_AGENT_STEPS, ZH_FILENAME } from "@/lib/sim/zenohosp/constants";
import { cn } from "@/lib/utils";

const TOTAL = ZH_AGENT_STEPS.reduce((n, s) => n + s.ms, 0);
/** Pause on "complete" before handing over, so the last tick registers. */
const HANDOFF_MS = 900;

const STEP_END = ZH_AGENT_STEPS.reduce<number[]>((acc, s) => [...acc, (acc.at(-1) ?? 0) + s.ms], []);

type Tone = "info" | "flag" | "done";
/** What the agent "says" while it works. Flags quote real findings from zenohosp/analysis.ts. */
const LOG: { at: number; text: string; tone: Tone }[] = [
  { at: 250, text: `${ZH_FILENAME} · 17 pages · 16.2 MB`, tone: "info" },
  { at: 1700, text: "14 sections · 60 features listed across the module map", tone: "info" },
  { at: 2300, text: "9 module subdomains: hms, inventory, lab, assets, people, pharmacy, ot, finance, directory", tone: "info" },
  { at: 3100, text: "Readers: CEO (business case) · Product Manager (workflows) · Developer (architecture)", tone: "info" },
  { at: 4150, text: "p. 1 — “8 Integrated Modules” vs 9 module subdomains → conflict", tone: "flag" },
  { at: 4600, text: "p. 2 — “+70” clients, no unit or context → missing evidence", tone: "flag" },
  { at: 5050, text: "p. 5 vs p. 7 — assets.zenohosp.com ≠ asset.zenohosp.com → conflict", tone: "flag" },
  { at: 5450, text: "pp. 4–5 — UHID, FEFO, GRN, AMC, GSTR-2B never defined → undefined terms", tone: "flag" },
  { at: 5850, text: "Pricing, ROI, hosting, security: not stated → stakeholder gaps", tone: "flag" },
  { at: 6700, text: "11 findings · 4 high priority · each linked to its page", tone: "done" },
];

/** Simulated Furrow AI agent run on zenohosp-brochure.pdf (≈7 s), then `onDone`. Same steps and timing with reduced motion. */
export function FurrowAgentRun({ onDone }: { onDone: () => void }) {
  const reduce = useReduceMotion();
  const [t, setT] = useState(0);
  const done = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now() - start;
      setT(Math.min(now, TOTAL));
      if (now >= TOTAL + HANDOFF_MS && !done.current) {
        done.current = true;
        window.clearInterval(id);
        onDoneRef.current();
      }
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  const pct = Math.round((t / TOTAL) * 100);
  const complete = t >= TOTAL;
  const lines = LOG.filter((l) => l.at <= t);
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  return (
    <section aria-label="Furrow AI agent run" className="mt-4 overflow-hidden rounded-xl border border-lx-line bg-white" data-testid="furrow-agent-run">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-lg bg-lx-cream text-lx-accent-ink" aria-hidden>
          <ScanSearch className="size-4" />
          {!complete && !reduce && <span className="absolute -top-0.5 -right-0.5 size-2.5 animate-pulse rounded-full bg-lx-accent ring-2 ring-white" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-lx-ink">Furrow AI agent · friction detector</p>
          <p className="truncate text-[12px] text-lx-muted">
            {complete ? "Analysis complete · opening Furrow AI analysis…" : `Reading ${ZH_FILENAME} for the places readers will stall`}
          </p>
        </div>
        <span className="text-[13px] font-semibold text-lx-ink tabular-nums" aria-hidden>
          {pct}%
        </span>
      </div>
      <div
        className="h-1 bg-lx-cream"
        role="progressbar"
        aria-label="Furrow AI analysis progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className={cn("h-full bg-lx-accent", !reduce && "transition-[width] duration-100 ease-linear")} style={{ width: `${pct}%` }} />
      </div>

      <div className="grid gap-0 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <ol className="space-y-0.5 px-4 py-4 sm:px-5" aria-label="Steps">
          {ZH_AGENT_STEPS.map((s, i) => {
            const end = STEP_END[i]!;
            const begin = end - s.ms;
            const state = t >= end ? "done" : t >= begin ? "active" : "pending";
            return (
              <li key={s.id} className="flex items-start gap-3 py-1.5" aria-current={state === "active" ? "step" : undefined}>
                <span
                  className={cn(
                    "mt-px grid size-5 shrink-0 place-items-center rounded-full",
                    state === "done" && "bg-emerald-600 text-white",
                    state === "active" && "bg-lx-peach text-lx-accent-ink",
                    state === "pending" && "border border-lx-line bg-white",
                  )}
                  aria-hidden
                >
                  {state === "done" ? <Check className="size-3" strokeWidth={3} /> : state === "active" ? <Loader2 className={cn("size-3", !reduce && "animate-spin")} /> : null}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-[13.5px] font-medium", state === "pending" ? "text-lx-muted" : "text-lx-ink")}>
                    {s.label}
                    <span className="sr-only"> — {state === "done" ? "done" : state === "active" ? "in progress" : "waiting"}</span>
                  </span>
                  <span className="block text-[12px] text-lx-muted">{s.detail}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="relative border-t border-lx-line bg-lx-canvas/70 md:border-t-0 md:border-l">
          <p className="px-4 pt-3 text-[10.5px] font-medium tracking-[0.08em] text-lx-muted uppercase sm:px-5">Agent log</p>
          <ol
            ref={logRef}
            aria-live="polite"
            className="h-[220px] space-y-1.5 overflow-y-auto px-4 pt-2 pb-3 font-mono text-[11.5px] leading-relaxed [mask-image:linear-gradient(to_bottom,transparent,black_14px)] sm:px-5 md:absolute md:inset-x-0 md:top-7 md:bottom-0 md:h-auto"
          >
            <AnimatePresence initial={false}>
              {lines.map((l) => (
                <motion.li
                  key={l.at}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={cn("flex gap-2", l.tone === "flag" ? "text-[#9A4316]" : l.tone === "done" ? "font-medium text-emerald-800" : "text-lx-ink/70")}
                >
                  <span aria-hidden className="shrink-0 text-lx-muted/80 tabular-nums">
                    {(l.at / 1000).toFixed(1)}s
                  </span>
                  <span className="min-w-0">{l.text}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </div>
      </div>
    </section>
  );
}
