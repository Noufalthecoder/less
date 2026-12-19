"use client";

import { motion } from "motion/react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { FOCUS, SectionHead, WRAP } from "./parts";

const ROWS = [
  { claim: "31% lower cost per resolved ticket in year one.", ref: "p.4 · §2.1", passage: "…we project a 31% reduction in cost per resolved ticket within the first twelve months…" },
  { claim: "Customer data is hosted in-region.", ref: "p.14 · §5.2", passage: "Customer data is hosted in the contracted region and is not used to train shared models." },
  { claim: "Rollout starts with a 12-store pilot.", ref: "p.8 · §3.4", passage: "A pilot across twelve stores precedes the network-wide rollout, with a go/no-go review at week six." },
  { claim: "Training is included in the licence.", ref: "Conflict · p.5 vs p.9", passage: "p.5: “Rollout is billed separately.”   p.9: “Training is covered by the licence.”   — flagged for review", conflict: true },
];

export function Evidence() {
  const reduce = useReduceMotion();
  const [sel, setSel] = React.useState(0);
  return (
    <section id="evidence" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Trust by design"
          title="Every important answer should have an address."
          lead="Source-linked claims, page and passage references, clear “not stated” responses, conflicts flagged for review, and human approval before publishing."
        />

        <div className="mt-12 rounded-2xl border border-lp-line bg-white p-4 md:p-6">
          <div className="mb-3 hidden grid-cols-[1fr_5rem_1fr] font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase md:grid">
            <span>Brochure claim</span>
            <span />
            <span>Source document</span>
          </div>
          <ul className="space-y-3">
            {ROWS.map((r, i) => {
              const on = sel === i;
              return (
                <li key={r.claim} className="grid items-stretch gap-2 md:grid-cols-[1fr_5rem_1fr] md:gap-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSel(i)}
                    className={cn(
                      "rounded-lg border p-4 text-left text-sm transition-colors",
                      on ? "border-lp-accent bg-lp-accent-soft" : "border-lp-line hover:border-lp-accent",
                      FOCUS,
                    )}
                  >
                    <span className="block text-lp-ink">{r.claim}</span>
                    <span className={cn("mt-2 block font-mono text-[11px]", r.conflict ? "text-[#8a6a1c]" : "text-lp-accent-ink")}>{r.ref}</span>
                  </button>

                  <div className="hidden items-center md:flex" aria-hidden>
                    <motion.span
                      key={`${i}-${on}`}
                      className="h-px w-full origin-left bg-lp-accent"
                      initial={reduce ? false : { scaleX: 0 }}
                      animate={{ scaleX: on ? 1 : 0 }}
                      transition={{ duration: 0.5, ease: EASE }}
                    />
                  </div>

                  <p
                    className={cn(
                      "rounded-lg border p-4 text-sm leading-6 transition-colors",
                      on ? (r.conflict ? "border-lp-heat bg-lp-heat/15 text-lp-ink" : "border-lp-accent bg-lp-accent-soft text-lp-ink") : "border-lp-line text-lp-muted",
                    )}
                  >
                    {r.passage}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-lp-muted">Click a claim to trace it to its passage. Sample content.</p>
        </div>
      </div>
    </section>
  );
}
