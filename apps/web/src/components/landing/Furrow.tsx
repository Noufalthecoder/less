"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { FOCUS, SectionHead, Rise, WRAP } from "./parts";

const PAGE = [
  { id: "s1", h: "Why now", t: "Support volume has doubled while headcount is flat.", heat: 0 },
  { id: "s2", h: "How it works", t: "The engine resolves routine intents and escalates the rest using the usual workflow.", heat: 0.75, flags: ["Ambiguous language", "Revisited 3×"], fix: "Define “routine intents” and name the five most common ones." },
  { id: "s3", h: "Commercials", t: "Platform licence billed annually. Rollout billed separately.", heat: 0.2 },
  { id: "s4", h: "Security", t: "Data is handled in line with industry standards.", heat: 0.9, flags: ["Evidence missing", "Reader question: where is data hosted?"], fix: "State hosting region and the retention period, citing the security annex." },
  { id: "s5", h: "Rollout", t: "Pilot in twelve stores, then network-wide by week ten.", heat: 0.1 },
];

export function Furrow() {
  const [friction, setFriction] = React.useState(true);
  const [sel, setSel] = React.useState("s2");
  const cur = PAGE.find((p) => p.id === sel)!;

  return (
    <section id="furrow" className="scroll-mt-20 border-t border-lp-line bg-lp-surface/50 py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Beyond engagement analytics"
          title="Analytics tell you who opened it. Furrow AI helps reveal where the story stopped making sense."
          lead={
            <>
              <p>
                A reader may spend a long time on a section, revisit a paragraph, or move back and forth through a page. These are possible friction signals — not
                proof of what the reader is thinking.
              </p>
              <p className="mt-4">Furrow AI combines source analysis with reader interaction signals to help authors find and fix confusing content.</p>
            </>
          }
        />

        <Rise className="mt-10">
          <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">It can surface</p>
          <ul className="mt-4 grid gap-x-8 gap-y-2 text-[0.95rem] text-lp-ink sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Ambiguous or undefined language",
              "Claims without supporting evidence",
              "Conflicting statements",
              "Dense passages, tables and explanations",
              "Sections readers repeatedly revisit",
              "Questions the source does not answer",
            ].map((x) => (
              <li key={x} className="flex gap-2.5 border-t border-lp-line py-2.5">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-lp-accent" />
                {x}
              </li>
            ))}
          </ul>
        </Rise>

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <Rise className="lg:col-span-7">
            <div className="rounded-2xl border border-lp-line bg-white p-5 md:p-7">
              <div className="mb-5 flex items-center justify-between">
                <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">Brochure preview · sample data</p>
                <div role="group" aria-label="View" className="flex gap-1 rounded-full bg-lp-surface p-1 text-xs">
                  {[
                    [false, "Normal"],
                    [true, "Friction"],
                  ].map(([v, l]) => (
                    <button
                      key={String(l)}
                      type="button"
                      aria-pressed={friction === v}
                      onClick={() => setFriction(v as boolean)}
                      className={cn("rounded-full px-3 py-1 transition-colors", friction === v ? "bg-lp-ink text-lp-canvas" : "text-lp-muted", FOCUS)}
                    >
                      {l as string}
                    </button>
                  ))}
                </div>
              </div>
              <ul className="space-y-2">
                {PAGE.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setSel(s.id)}
                      aria-pressed={sel === s.id}
                      className={cn(
                        "relative block w-full overflow-hidden rounded-lg border p-4 text-left transition-colors",
                        sel === s.id ? "border-lp-accent" : "border-lp-line",
                        FOCUS,
                      )}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-0 bg-lp-heat transition-opacity duration-500"
                        style={{ opacity: friction ? s.heat * 0.28 : 0 }}
                      />
                      <span className="relative block text-sm font-medium text-lp-ink">{s.h}</span>
                      <span className="relative mt-1 block text-sm leading-6 text-lp-muted">{s.t}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </Rise>

          <Rise delay={0.12} className="lg:col-span-5">
            <aside aria-live="polite" className="h-full rounded-2xl border border-lp-line bg-white p-5 md:p-7">
              <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">Author panel · {cur.h}</p>
              {cur.flags ? (
                <>
                  <p className="mt-4 text-sm font-medium text-lp-ink">Potential friction</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {cur.flags.map((f) => (
                      <li key={f} className="rounded-full border border-lp-heat/60 bg-lp-heat/15 px-2.5 py-1 text-xs text-lp-ink">
                        {f}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 text-sm font-medium text-lp-ink">Suggested revision</p>
                  <p className="mt-2 rounded-lg bg-lp-accent-soft p-3 text-sm leading-6 text-lp-accent-ink">{cur.fix}</p>
                  <div className="mt-4 flex gap-2 text-xs">
                    <span className="rounded-full bg-lp-ink px-3 py-1.5 text-lp-canvas">Approve</span>
                    <span className="rounded-full border border-lp-line px-3 py-1.5 text-lp-muted">Edit first</span>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-sm leading-6 text-lp-muted">No friction signals on this section.</p>
              )}
              <ol className="mt-7 space-y-1.5 border-t border-lp-line pt-5 text-sm text-lp-muted">
                <li>1. Review a section-level friction map.</li>
                <li>2. Inspect the source passage and reader question.</li>
                <li>3. Review an AI-suggested rewrite.</li>
                <li>4. Approve and publish the improved version.</li>
              </ol>
              <p className="mt-6 text-xs leading-5 text-lp-muted">
                Furrow AI treats behaviour as a signal, not a conclusion — it does not claim to know a reader&apos;s intent. Demo metrics are simulated.
              </p>
            </aside>
          </Rise>
        </div>
      </div>
    </section>
  );
}
