"use client";

import { motion } from "motion/react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { Eyebrow, FOCUS, PulseDot, RiseLines, WRAP, useGoTo } from "./parts";

/** The curtain preloader clears at ~1s; hero motion starts just after it. */
const PRE = 0.9;

/** One source document branching into three stakeholder experiences. Pure SVG; strokes draw once, then stay. */
function Branching() {
  const reduce = useReduceMotion();
  const targets = [
    { y: 40, label: "CEO", line: "Business case · ROI" },
    { y: 150, label: "PRODUCT", line: "Customer fit · roadmap" },
    { y: 260, label: "ENGINEERING", line: "Architecture · risk" },
  ];
  // Always animate to the final state: if reduced motion is detected after hydration the elements still end up visible.
  const t = (delay: number, duration: number) => (reduce ? { duration: 0 } : { duration, ease: EASE, delay: delay + PRE });
  const pop = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, x: 12 },
    animate: { opacity: 1, x: 0 },
    transition: t(delay, 0.7),
  });
  return (
    <svg
      viewBox="0 0 900 340"
      role="img"
      aria-label="One source document branches into three stakeholder experiences: CEO, Product and Engineering. Every claim stays linked to the same source."
      className="h-auto w-full"
    >
      <motion.g initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={t(0.5, 0.6)}>
        <rect x="8" y="100" width="170" height="140" rx="6" fill="#fff" stroke="#d9d8d0" />
        <text x="24" y="126" fontSize="10" fontFamily="monospace" fill="#666860" letterSpacing="1.6">
          SOURCE · 40 PAGES
        </text>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x="24" y={142 + i * 14} width={i % 3 === 2 ? 84 : 130} height="5" rx="2.5" fill="#e8e7df" />
        ))}
        <circle cx="178" cy="170" r="4" fill="#657765" />
      </motion.g>

      {targets.map((t, i) => (
        <path
          key={t.label}
          d={`M178 170 C 330 170, 360 ${t.y + 30}, 520 ${t.y + 30}`}
          pathLength={1}
          fill="none"
          stroke="#657765"
          strokeWidth="1.4"
          className="lp-draw"
          style={{ animationDelay: `${0.9 + PRE + i * 0.18}s` }}
        />
      ))}

      {targets.map((t, i) => (
        <motion.g key={t.label} {...pop(1.5 + i * 0.16)}>
          <rect x="520" y={t.y} width="372" height="60" rx="6" fill="#fff" stroke="#d9d8d0" />
          <circle cx="540" cy={t.y + 30} r="4" fill="#657765" />
          <text x="556" y={t.y + 26} fontSize="10" fontFamily="monospace" letterSpacing="1.6" fill="#191b18">
            {t.label}
          </text>
          <text x="556" y={t.y + 44} fontSize="12" fill="#666860">
            {t.line}
          </text>
          <rect x="760" y={t.y + 22} width={96 - i * 18} height="5" rx="2.5" fill="#e2e9e0" />
          <rect x="760" y={t.y + 34} width={64 + i * 10} height="5" rx="2.5" fill="#e8e7df" />
        </motion.g>
      ))}

      {!reduce &&
        targets.map((t, i) => (
          <circle key={`dot-${t.label}`} r="3" fill="#657765" opacity="0.9">
            <animateMotion
              dur="3.2s"
              begin={`${2.6 + PRE + i * 0.5}s`}
              repeatCount="2"
              path={`M178 170 C 330 170, 360 ${t.y + 30}, 520 ${t.y + 30}`}
              fill="freeze"
            />
          </circle>
        ))}
    </svg>
  );
}

export function Hero() {
  const go = useGoTo();
  return (
    <section id="top" className="relative overflow-hidden bg-lp-canvas pt-28 pb-16 md:pt-36">
      <div className={WRAP}>
        <Eyebrow>Content, reimagined</Eyebrow>

        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <h1 className="text-[clamp(3.2rem,9.2vw,8.25rem)] leading-[0.9] font-medium tracking-[-0.06em] text-lp-ink lg:col-span-9">
            <RiseLines
              immediate
              delay={0.15 + PRE}
              lines={[
                { text: "Less", className: "" },
                { text: "content.", className: "lg:pl-[7vw]" },
                { text: "More", className: "lg:pl-[1vw]" },
                { text: "decisions.", className: "lg:pl-[9vw]" },
              ]}
            />
          </h1>

          <motion.aside
            className="self-start border-l border-lp-accent pl-5 lg:col-span-3 lg:mt-6"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.9 + PRE }}
          >
            <p className="text-[1.05rem] leading-7 font-medium text-lp-ink">
              Turn one business document into clear, evidence-backed experiences for every person involved in the decision.
            </p>
            <p className="mt-4 text-sm leading-6 text-lp-muted">
              A CEO needs the business case. A product manager needs customer and roadmap fit. A technical lead needs architecture, integrations and
              risk — without digging through the same 40-page document.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href="#access"
                onClick={(e) => go(e, "#access")}
                className={cn("rounded-full bg-lp-ink px-5 py-2.5 text-sm font-medium text-lp-canvas transition-colors hover:bg-lp-accent-ink", FOCUS)}
              >
                Request access
              </a>
              <a
                href="#demo"
                onClick={(e) => go(e, "#demo")}
                className={cn("rounded-full border border-lp-line px-5 py-2.5 text-sm text-lp-ink transition-colors hover:bg-lp-surface", FOCUS)}
              >
                Explore the experience
              </a>
            </div>
          </motion.aside>
        </div>

        <div className="mt-14 md:mt-20">
          <Branching />
          <div className="mt-4 flex items-center justify-between font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">
            <span>IN / One source document</span>
            <span className="hidden xl:block">One source of truth. Multiple decision journeys. Every claim traceable.</span>
            <span className="flex items-center gap-2">
              OUT / Three decision journeys <PulseDot />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
