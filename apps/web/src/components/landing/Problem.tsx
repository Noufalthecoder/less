"use client";

import { Rise, RiseLines, WRAP, Eyebrow } from "./parts";
import { cn } from "@/lib/utils";

const COLS = [
  { who: "The CEO", q: "Is the investment worth it? What changes for the business?", hot: [0, 3] },
  { who: "The Product Manager", q: "Does this solve a real customer problem? How does it fit the roadmap?", hot: [2, 5] },
  { who: "The Technical Lead", q: "Can we integrate it? Is it secure, feasible and maintainable?", hot: [4, 7] },
];
const WIDTHS = [100, 86, 94, 70, 98, 82, 90, 60];

export function Problem() {
  return (
    <section id="problem" className="scroll-mt-20 bg-lp-canvas py-24 md:py-36">
      <div className={WRAP}>
        <Rise>
          <Eyebrow>The problem</Eyebrow>
        </Rise>
        <h2 className="mt-6 max-w-4xl text-[clamp(2.1rem,5.6vw,4.6rem)] leading-[1.02] font-medium tracking-[-0.05em] text-lp-ink">
          <RiseLines
            lines={[
              { text: "One document was never" },
              { text: "meant for every" },
              { text: "decision-maker." },
            ]}
          />
        </h2>
        <Rise delay={0.1} className="mt-8 max-w-xl text-[1.05rem] leading-7 text-lp-muted">
          The same proposal lands on different desks and creates different questions. Most documents make everyone search for their own answers. LESS.
          starts with the decision each person needs to make.
        </Rise>

        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-lp-line bg-lp-line md:grid-cols-3">
          {COLS.map((c, ci) => (
            <Rise key={c.who} delay={ci * 0.12} y={26} className="bg-lp-canvas p-6 md:p-8">
              <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">{c.who}</p>
              <p className="mt-3 min-h-[5.5rem] text-lg leading-snug font-medium tracking-tight text-lp-ink">{c.q}</p>
              <div className="mt-6 space-y-2.5" aria-hidden>
                {WIDTHS.map((w, i) => {
                  const hot = c.hot.includes(i) || c.hot.includes(i - 1);
                  return (
                    <div
                      key={i}
                      style={{ width: `${w}%` }}
                      className={cn("h-2 rounded-full transition-colors", hot ? "bg-lp-accent" : "bg-lp-surface")}
                    />
                  );
                })}
              </div>
              <p className="mt-5 text-xs text-lp-muted">Same source. Different passages that matter.</p>
            </Rise>
          ))}
        </div>
      </div>
    </section>
  );
}
