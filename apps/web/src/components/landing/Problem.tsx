"use client";

import { motion, type MotionValue, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { Eyebrow, Rise, RiseLines, WRAP } from "./parts";
import { Thread } from "./scene";

const COLS = [
  { who: "The CEO", q: "Is the investment worth it? What changes for the business?", hot: [0, 3] },
  { who: "The Product Manager", q: "Does this solve a real customer problem? How does it fit the roadmap?", hot: [2, 5] },
  { who: "The Technical Lead", q: "Can we integrate it? Is it secure, feasible and maintainable?", hot: [4, 7] },
];
const LEAD = "The same proposal lands on different desks and creates different questions. Most documents make everyone search for their own answers. LESS. starts with the decision each person needs to make.";
const HOT_FROM = LEAD.split(" ").indexOf("decision") - 1;

function Word({ w, i, n, p, hot }: { w: string; i: number; n: number; p: MotionValue<number>; hot: boolean }) {
  const o = useTransform(p, [Math.min(i / n, 0.98), Math.min((i + 1.5) / n, 1)], [0.18, 1], { clamp: true });
  return (
    <motion.span style={{ opacity: o }} className={cn(hot && "text-lp-accent-ink")}>
      {w}{" "}
    </motion.span>
  );
}

/** The statement fills from muted to ink, word by word, as it scrolls through the middle of the screen. */
function FillText() {
  const reduce = useReduceMotion();
  const ref = React.useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const words = LEAD.split(" ");
  return (
    <p ref={ref} className="mt-10 max-w-4xl text-[clamp(1.5rem,3vw,2.5rem)] leading-[1.18] font-medium tracking-[-0.035em] text-lp-ink">
      {reduce
        ? LEAD
        : words.map((w, i) => <Word key={i} w={w} i={i} n={words.length} p={scrollYProgress} hot={i >= HOT_FROM} />)}
    </p>
  );
}

const WIDTHS = [100, 86, 94, 70, 98, 82, 90, 60];

export function Problem() {
  const ref = React.useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const thread = useTransform(scrollYProgress, [0, 0.55], [0, 1], { clamp: true });
  return (
    <section ref={ref} id="problem" className="relative scroll-mt-20 bg-lp-canvas py-24 md:py-36">
      <Thread grow={thread} className="top-0 right-[8vw] hidden h-[70%] lg:block" />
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
        <FillText />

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
