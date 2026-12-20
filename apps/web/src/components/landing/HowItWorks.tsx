"use client";

import { AnimatePresence, motion, type MotionValue, useMotionValueEvent, useTransform } from "motion/react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { block, Cluster, type G, Iso } from "./cubes";
import { Eyebrow, SectionHead, WRAP } from "./parts";
import { Scene, scrollSceneTo } from "./scene";

const STEPS = [
  { n: "01", t: "Upload", d: "Bring a proposal, product brief, presentation or knowledge document.", pv: ["proposal.pdf", "product-brief.docx", "deck.pptx"] },
  { n: "02", t: "Understand", d: "LESS. extracts important information and maps it to stakeholder needs.", pv: ["CEO → ROI, investment", "Product → fit, adoption", "Engineering → APIs, security"] },
  { n: "03", t: "Generate", d: "Create a tailored interactive experience for each audience.", pv: ["CEO brochure · 6 pages", "Product brochure · 7 pages", "Engineering brochure · 8 pages"] },
  { n: "04", t: "Refine", d: "Edit pages manually or use prompts to rewrite, reorganise, and improve individual sections.", pv: ["“Make this section shorter”", "“Lead with the risk”", "Locked: pricing table"] },
  { n: "05", t: "Validate", d: "Furrow AI checks for ambiguity, missing evidence, conflicting claims and content friction.", pv: ["Ambiguous term · p.3", "Evidence missing · p.5", "Conflict · p.2 vs p.7"] },
  { n: "06", t: "Publish", d: "Share a live experience. Each reader follows a relevant path.", pv: ["One share link", "Role entry links", "Version pinned or latest"] },
] as const;

function Static() {
  const reduce = useReduceMotion();
  const [active, setActive] = React.useState(0);
  const refs = React.useRef<(HTMLLIElement | null)[]>([]);

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const step = STEPS[active] ?? STEPS[0];
  return (
      <div className={WRAP}>
        <SectionHead eyebrow="From document to decision" title="One source. A better journey." />

        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          <ol className="lg:col-span-6">
            {STEPS.map((s, i) => (
              <li
                key={s.n}
                data-i={i}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                className={cn(
                  "relative border-t border-lp-line py-9 pl-8 transition-opacity duration-500 md:py-12",
                  i === active ? "opacity-100" : "opacity-45",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-[2.9rem] left-0 size-2 rounded-full transition-colors md:top-[3.7rem]",
                    i === active ? "bg-lp-accent" : "bg-lp-line",
                  )}
                />
                <p className="font-mono text-xs tracking-[0.18em] text-lp-muted">{s.n}</p>
                <h3 className="mt-2 text-2xl font-medium tracking-tight text-lp-ink">{s.t}</h3>
                <p className="mt-2 max-w-md text-[0.98rem] leading-7 text-lp-muted">{s.d}</p>
                {/* Mobile: the preview sits with its step. */}
                <ul className="mt-4 space-y-1.5 lg:hidden">
                  {s.pv.map((x) => (
                    <li key={x} className="rounded-md border border-lp-line bg-white px-3 py-2 text-xs text-lp-ink">
                      {x}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>

          <div className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-28 rounded-2xl border border-lp-line bg-white p-6">
              <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">
                {step.n} / {step.t}
              </p>
              <AnimatePresence mode="wait">
                <motion.ul
                  key={step.n}
                  className="mt-5 space-y-2.5"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  {step.pv.map((x) => (
                    <li key={x} className="rounded-lg border border-lp-line bg-lp-canvas px-4 py-3 text-sm text-lp-ink">
                      {x}
                    </li>
                  ))}
                </motion.ul>
              </AnimatePresence>
              <p className="mt-5 text-xs text-lp-muted">Illustrative preview.</p>
            </div>
          </div>
        </div>
      </div>
  );
}

/* ---------------------------------------------------------------- pinned scene */

const WORDS = [
  { w: "One", from: ["-4vw", "46vh"] },
  { w: "source.", from: ["34vw", "22vh"] },
  { w: "A", from: ["12vw", "58vh"] },
  { w: "better", from: ["44vw", "40vh"] },
  { w: "journey.", from: ["18vw", "30vh"] },
];
const SAT: { x: number; y: number; cells: G[] }[] = [
  { x: 22, y: 50, cells: [[0, 0, 0], [1, 0, 0], [0, 1, 0]] },
  { x: 31, y: 70, cells: [[0, 0, 0], [0, 0, 1], [1, 0, 0], [1, 1, 0]] },
  { x: 41, y: 36, cells: [[0, 0, 0], [0, 1, 0], [0, 2, 0]] },
  { x: 60, y: 34, cells: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 1, 0]] },
  { x: 69, y: 70, cells: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 1, 0]] },
  { x: 79, y: 49, cells: [[0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1], [1, 0, 0]] },
];
const HUB = { x: 50, y: 52 };
const CONVERGE = 0.24;
const RUN = [0.32, 0.94] as const;

function Word({ p, w, from }: { p: MotionValue<number>; w: string; from: string[] }) {
  const x = useTransform(p, [0, CONVERGE], [from[0] ?? "0vw", "0vw"]);
  const y = useTransform(p, [0, CONVERGE], [from[1] ?? "0vh", "0vh"]);
  return (
    <motion.span className="mr-[0.24em] inline-block" style={{ x, y }}>
      {w}
    </motion.span>
  );
}

function Satellite({ p, i }: { p: MotionValue<number>; i: number }) {
  const sat = SAT[i]!;
  const at = RUN[0] + (i / STEPS.length) * (RUN[1] - RUN[0]);
  const o = useTransform(p, [at - 0.03, at + 0.02], [0, 1]);
  const yy = useTransform(p, [at - 0.03, at + 0.04], [30, 0]);
  const draw = useTransform(p, [at - 0.02, at + 0.05], [0, 1]);
  return (
    <>
      <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <motion.path
          d={`M${HUB.x} ${HUB.y} L${sat.x} ${sat.y}`}
          stroke="#eb5027"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          fill="none"
          style={{ pathLength: draw }}
        />
        <motion.path
          d={`M${HUB.x} ${HUB.y} L${sat.x} ${sat.y}`}
          stroke="#eb5027"
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
          fill="none"
          className="lp-ray"
          style={{ opacity: draw }}
        />
      </svg>
      <motion.div className="absolute" style={{ left: `${sat.x}%`, top: `${sat.y}%`, opacity: o, y: yy }}>
        <Iso className="top-0 left-0">
          <Cluster cells={sat.cells} s={14} />
        </Iso>
        <p className="absolute top-7 left-0 -translate-x-1/2 font-mono text-[10px] tracking-[0.16em] whitespace-nowrap text-lp-muted uppercase">
          {STEPS[i]!.n} · {STEPS[i]!.t}
        </p>
      </motion.div>
    </>
  );
}

function Stage({ p }: { p: MotionValue<number> }) {
  const [active, setActive] = React.useState(0);
  useMotionValueEvent(p, "change", (v) => {
    const k = Math.min(STEPS.length - 1, Math.max(0, Math.floor(((v - RUN[0]) / (RUN[1] - RUN[0])) * STEPS.length)));
    setActive((n) => (n === k ? n : k));
  });
  const hubY = useTransform(p, [0.16, 0.32], [260, 0]);
  const hubO = useTransform(p, [0.16, 0.26], [0, 1]);
  const fill = useTransform(p, [RUN[0], RUN[1]], [0, 1]);
  const chrome = useTransform(p, [0.2, 0.3], [0, 1]);
  const step = STEPS[active] ?? STEPS[0];

  return (
    <div className="relative h-full bg-lp-surface/50">
      <div className={cn(WRAP, "relative h-full pt-24")}>
        <Eyebrow>From document to decision</Eyebrow>
        <h2 className="mt-4 text-[clamp(2.2rem,4.6vw,4rem)] leading-[1.02] font-medium tracking-[-0.045em] text-lp-ink">
          {WORDS.map((w) => (
            <Word key={w.w} p={p} w={w.w} from={w.from} />
          ))}
          <motion.span aria-hidden className="ml-1 inline-block size-2.5 rounded-full bg-lp-accent align-baseline" style={{ opacity: chrome }} />
        </h2>

        {/* Caption for the active step */}
        <motion.div className="absolute top-28 right-10 w-72 border-l border-lp-accent pl-4" style={{ opacity: chrome }}>
          <p className="font-mono text-[10px] tracking-[0.18em] text-lp-accent-ink uppercase">
            {step.n} / {step.t}
          </p>
          <p key={step.n} className="lp-swap mt-2 text-sm leading-6 text-lp-ink">
            {step.d}
          </p>
        </motion.div>

        <motion.p
          className="absolute top-1/2 left-0 origin-left -rotate-90 font-mono text-[10px] tracking-[0.2em] whitespace-nowrap text-lp-muted uppercase"
          style={{ opacity: chrome }}
        >
          One source → six steps
        </motion.p>
      </div>

      {/* Hub block and one satellite per step */}
      {SAT.map((_, i) => (
        <Satellite key={i} p={p} i={i} />
      ))}
      <motion.div className="absolute" style={{ left: `${HUB.x}%`, top: `${HUB.y}%`, y: hubY, opacity: hubO }}>
        <Iso className="top-0 left-0">
          <Cluster cells={block(3)} s={24} />
        </Iso>
      </motion.div>

      {/* Bottom stepper */}
      <motion.div className={cn(WRAP, "absolute inset-x-0 bottom-8")} style={{ opacity: chrome }}>
        <div className="relative h-px bg-lp-line">
          <motion.div className="absolute inset-y-0 left-0 w-full origin-left bg-lp-accent" style={{ scaleX: fill }} />
        </div>
        <ol className="mt-4 grid grid-cols-6 gap-4">
          {STEPS.map((s, i) => (
            <li key={s.n}>
              <button
                type="button"
                onClick={(e) => scrollSceneTo(e.currentTarget, RUN[0] + ((i + 0.5) / STEPS.length) * (RUN[1] - RUN[0]))}
                aria-current={i === active ? "step" : undefined}
                className={cn("text-left transition-opacity duration-300", i <= active ? "opacity-100" : "opacity-40")}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-lp-ink">
                  <span className={cn("size-1.5 rounded-full", i <= active ? "bg-lp-accent" : "bg-lp-line")} />
                  {s.t}
                </span>
                <span className="mt-1 line-clamp-2 block text-xs leading-5 text-lp-muted">{s.d}</span>
              </button>
            </li>
          ))}
        </ol>
      </motion.div>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-t border-lp-line bg-lp-surface/50 py-24 md:py-32 lg:py-0">
      <Scene screens={5} stage={Stage} fallback={<Static />} />
    </section>
  );
}
