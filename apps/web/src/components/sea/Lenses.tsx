"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { LENSES } from "./Brochure";
import { SEA_FOCUS } from "./Nav";
import { Reveal } from "./Reveal";

const CYCLE_MS = 4500;

/** Browser-framed brochure page for the selected stakeholder. */
function Page({ i }: { i: number }) {
  const l = LENSES[i] ?? LENSES[0]!;
  return (
    <div key={l.id} className="sea-swap p-5 md:p-7">
      <div className="relative overflow-hidden rounded-2xl p-6 text-white" style={{ background: `linear-gradient(120deg, ${l.color}, #0b3d5c)` }}>
        <p className="text-[11px] font-medium tracking-wide text-white/75 uppercase">For {l.role}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{l.title}</p>
        <svg aria-hidden className="absolute right-0 bottom-0 h-16 w-2/3 opacity-30" viewBox="0 0 300 60" preserveAspectRatio="none">
          <path d="M0 40 C 50 20, 100 20, 150 40 S 250 60, 300 40 V60 H0 Z" fill="#fff" />
        </svg>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[...l.kpis, ["Confidence", "High"] as [string, string]].map(([k, val]) => (
          <div key={k} className="rounded-xl border border-sea-line bg-sea-foam p-3">
            <p className="text-[10px] tracking-wide text-sea-muted uppercase">{k}</p>
            <p className="mt-0.5 text-lg font-semibold text-sea-ink">{val}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex h-32 items-end gap-2 rounded-xl border border-sea-line bg-white p-3">
        {l.bars.concat(l.bars.slice().reverse()).map((h, j) => (
          <span
            key={j}
            className="sea-grow flex-1 rounded-md"
            style={{ height: `${h}%`, background: `linear-gradient(180deg, ${l.color}, ${l.color}55)`, "--d": `${j * 0.04}s` } as React.CSSProperties}
          />
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-full border border-sea-line bg-white py-1.5 pr-1.5 pl-4 text-sm text-sea-muted">
        Ask anything about this page…
        <span className="ml-auto grid size-8 place-items-center rounded-full bg-sea-ink text-white">↑</span>
      </div>
    </div>
  );
}

export function SeaLenses() {
  const [i, setI] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  React.useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((x) => (x + 1) % LENSES.length), CYCLE_MS);
    return () => clearTimeout(t);
  }, [i, paused]);

  return (
    <section id="lenses" className="relative scroll-mt-24 overflow-hidden bg-white py-16 md:py-20">
      <div aria-hidden className="absolute top-1/2 -right-40 h-[560px] w-[560px] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_106_61/0.18),transparent)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <Reveal>
          <p className="text-sm font-semibold text-sea-teal">One source, many lenses</p>
          <h2 className="mt-3 text-[clamp(32px,4.6vw,54px)] leading-[1.05] font-semibold tracking-[-0.035em] text-sea-ink">
            Same proposal.
            <br />
            Their questions.
          </h2>
          <div role="tablist" aria-label="Stakeholder view" className="mt-10 space-y-2" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            {LENSES.map((l, j) => (
              <button
                key={l.id}
                role="tab"
                aria-selected={i === j}
                onClick={() => {
                  setI(j);
                  setPaused(true);
                }}
                className={cn(
                  "relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition-[background-color,border-color,transform] duration-500",
                  i === j ? "border-sea-line bg-sea-foam" : "border-transparent hover:bg-sea-foam/60",
                  SEA_FOCUS,
                )}
              >
                <span className="size-2.5 rounded-full" style={{ background: l.color }} />
                <span className="font-medium text-sea-ink">{l.role}</span>
                <span className="ml-auto text-sm text-sea-muted">{l.title}</span>
                {i === j && !paused && (
                  <span
                    key={`p${i}`}
                    aria-hidden
                    className="absolute bottom-0 left-0 h-0.5 w-full origin-left"
                    style={{ background: l.color, animation: `sea-progress ${CYCLE_MS}ms linear both` }}
                  />
                )}
              </button>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-[28px] border border-sea-line bg-white shadow-[0_40px_90px_-40px_rgb(30_25_20/0.45)]" role="tabpanel">
            <div className="flex items-center gap-1.5 border-b border-sea-line px-5 py-3.5">
              {["#ff6b4a", "#f5c04a", "#3cc6d9"].map((c) => (
                <span key={c} className="size-2.5 rounded-full" style={{ background: c, opacity: 0.8 }} />
              ))}
              <span className="mx-auto rounded-full bg-sea-foam px-4 py-1 font-mono text-[11px] text-sea-muted">less.app/b/northwind · {(LENSES[i] ?? LENSES[0]!).role.toLowerCase()}</span>
            </div>
            <Page i={i} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
