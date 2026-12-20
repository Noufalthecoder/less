"use client";

import { motion, type MotionValue, useTransform } from "motion/react";
import { ArrowRight } from "lucide-react";

import { EASE, useReduceMotion } from "@/components/home/motion";

import { block, Cluster, Iso } from "./cubes";
import { Rise, SectionHead, WRAP } from "./parts";
import { Scene, Thread, useSeg } from "./scene";

const STEPS = [
  { t: "Understand the source", d: "Extract claims, capabilities, evidence, risks and requirements." },
  { t: "Understand the audience", d: "Identify stakeholder roles, priorities and unanswered questions." },
  { t: "Build the experience", d: "Generate a tailored, navigable brochure from the same source of truth." },
  { t: "Keep it accountable", d: "Link generated claims to source evidence and flag what is missing." },
];

/** What the source breaks into (step 01), and where each fragment lands (stage %). */
const PARTS = [
  { k: "Claims", x: 18, y: 66 },
  { k: "Capabilities", x: 33, y: 80 },
  { k: "Evidence", x: 50, y: 86 },
  { k: "Risks", x: 67, y: 80 },
  { k: "Requirements", x: 82, y: 66 },
];
const HUB = { x: 50, y: 34 };

const CELLS = block(3);
/** The 3×3×3 source block, sliced into one chunk per part (bottom layer first so upper chunks paint on top). */
const CHUNKS = [CELLS.slice(0, 6), CELLS.slice(6, 9).concat(CELLS.slice(9, 11)), CELLS.slice(11, 16), CELLS.slice(16, 21), CELLS.slice(21)];
const HANG = 15; // how far below the hub the block hangs (stage %)

function Fragment({ p, part, i, swingX }: { p: MotionValue<number>; part: (typeof PARTS)[number]; i: number; swingX: MotionValue<number> }) {
  const t = useTransform(p, [0.34 + i * 0.015, 0.56 + i * 0.015], [0, 1], { clamp: true, ease: (v) => 1 - Math.pow(1 - v, 3) });
  const left = useTransform(t, (v) => `${HUB.x + (part.x - HUB.x) * v}%`);
  const top = useTransform(t, (v) => `${HUB.y + HANG + (part.y - HUB.y - HANG) * v}%`);
  const x = useTransform([swingX, t] as const, ([sx, v]: number[]) => (sx ?? 0) * (1 - (v ?? 0)));
  const label = useTransform(p, [0.55, 0.64], [0, 1]);
  return (
    <motion.div className="absolute" style={{ left, top, x }}>
      <Iso className="top-0 left-0">
        <Cluster cells={CHUNKS[i] ?? []} s={26} accent={i === 2 ? [2] : []} />
      </Iso>
      <motion.p
        style={{ opacity: label }}
        className="absolute top-14 left-0 -translate-x-1/2 font-mono text-[10px] tracking-[0.18em] whitespace-nowrap text-lp-ink uppercase"
      >
        {part.k}
      </motion.p>
    </motion.div>
  );
}

function Ray({ p, part, i }: { p: MotionValue<number>; part: (typeof PARTS)[number]; i: number }) {
  const draw = useTransform(p, [0.42 + i * 0.02, 0.62 + i * 0.02], [0, 1], { clamp: true });
  const live = useTransform(p, [0.64, 0.7], [0, 1]);
  const d = `M${HUB.x} ${HUB.y} L${part.x} ${part.y - 4}`;
  return (
    <>
      <motion.path d={d} fill="none" stroke="#eb5027" strokeWidth={1} vectorEffect="non-scaling-stroke" style={{ pathLength: draw }} />
      <motion.path d={d} fill="none" stroke="#eb5027" strokeWidth={3} vectorEffect="non-scaling-stroke" className="lp-ray" style={{ opacity: live }} />
    </>
  );
}

/** Pinned: the source block hangs from the thread, swings, then breaks into what LESS. extracts from it. */
function Burst({ p }: { p: MotionValue<number> }) {
  const thread = useSeg(p, 0, 0.14);
  const swing = useTransform(p, [0.1, 0.19, 0.27, 0.33], [-10, 7, -3, 0]);
  const swingX = useTransform(swing, (d) => Math.sin((d * Math.PI) / 180) * 130);
  const string = useTransform(p, [0.33, 0.37], [1, 0]);
  const copy = useTransform(p, [0.06, 0.18], [0, 1]);
  const copyY = useTransform(p, [0.06, 0.18], [16, 0]);
  const hub = useTransform(p, [0.3, 0.36], [0, 1]);

  return (
    <div className="relative h-full bg-lp-canvas">
      <div className="absolute top-0 left-1/2 h-[34%] w-px">
        <Thread grow={thread} className="inset-0" />
      </div>

      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {PARTS.map((part, i) => (
          <Ray key={part.k} p={p} part={part} i={i} />
        ))}
      </svg>

      {/* The string the block hangs from */}
      <motion.div
        aria-hidden
        className="absolute w-px origin-top bg-lp-accent"
        style={{ left: `${HUB.x}%`, top: `${HUB.y}%`, height: `${HANG - 6}%`, rotate: useTransform(swing, (d) => -d), opacity: string }}
      />

      <motion.span aria-hidden className="absolute size-3 -translate-x-1/2 -translate-y-1/2" style={{ left: `${HUB.x}%`, top: `${HUB.y}%`, opacity: hub }}>
        <span className="lp-pulse absolute inset-0 rounded-full bg-lp-accent" />
        <span className="absolute inset-0 rounded-full bg-lp-accent ring-4 ring-lp-canvas" />
      </motion.span>

      {PARTS.map((part, i) => (
        <Fragment key={part.k} p={p} part={part} i={i} swingX={swingX} />
      ))}

      <motion.p
        style={{ opacity: copy, y: copyY }}
        className="absolute top-[30%] right-[calc(50%+3.5rem)] max-w-[17rem] text-right text-[1.05rem] leading-7 text-lp-ink"
      >
        LESS. reads the source, identifies <b className="font-medium">what matters to each stakeholder</b>,
      </motion.p>
      <motion.p style={{ opacity: copy, y: copyY }} className="absolute top-[30%] left-[calc(50%+3.5rem)] max-w-[17rem] text-[1.05rem] leading-7 text-lp-ink">
        and turns it into a <b className="font-medium">focused, interactive experience</b>.
      </motion.p>
    </div>
  );
}

function Panel({ title, children, delay }: { title: string; children: React.ReactNode; delay: number }) {
  const reduce = useReduceMotion();
  return (
    <motion.div
      className="rounded-xl border border-lp-line bg-white p-4"
      initial={reduce ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      <p className="font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase">{title}</p>
      <div className="mt-3">{children}</div>
    </motion.div>
  );
}

/** Stacked layout for small screens and reduced motion. */
function Static() {
  return (
    <div className={WRAP}>
      <p className="mt-6 max-w-2xl text-[1.05rem] leading-7 text-lp-muted">
        LESS. reads the source, identifies what matters to each stakeholder, and turns it into a focused, interactive experience.
      </p>
      <div className="mt-12 grid items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        <Panel title="Source" delay={0}>
          <div className="space-y-2" aria-hidden>
            {[100, 88, 94, 72, 90].map((w, i) => (
              <div key={i} style={{ width: `${w}%` }} className="h-1.5 rounded-full bg-lp-surface" />
            ))}
          </div>
        </Panel>
        <ArrowRight className="mx-auto hidden size-4 text-lp-muted md:block" aria-hidden />
        <Panel title="Content map" delay={0.25}>
          <ul className="space-y-1.5 text-xs text-lp-ink">
            {PARTS.map((x) => (
              <li key={x.k} className="flex items-center gap-2">
                <span aria-hidden className="size-1.5 rounded-full bg-lp-accent" />
                {x.k}
              </li>
            ))}
          </ul>
        </Panel>
        <ArrowRight className="mx-auto hidden size-4 text-lp-muted md:block" aria-hidden />
        <Panel title="Experiences" delay={0.5}>
          <ul className="space-y-1.5 text-xs text-lp-ink">
            {["CEO", "Product", "Engineering"].map((x) => (
              <li key={x} className="rounded-md bg-lp-accent-soft px-2 py-1">
                {x}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export function Product() {
  return (
    <section id="product" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas pt-24 pb-24 md:pt-32 md:pb-32">
      <div className={WRAP}>
        <SectionHead eyebrow="Meet LESS." title="Your content. Reimagined for every audience." />
      </div>

      <Scene screens={3.2} stage={Burst} fallback={<Static />} />

      <div className={WRAP}>
        <ol className="mt-16 grid gap-x-8 md:grid-cols-2 lg:mt-4 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Rise key={s.t} delay={i * 0.08}>
              <li className="border-t border-lp-line py-5">
                <span className="font-mono text-xs text-lp-accent-ink">0{i + 1}</span>
                <p className="mt-2 text-lg font-medium tracking-tight text-lp-ink">{s.t}</p>
                <p className="mt-1 text-sm leading-6 text-lp-muted">{s.d}</p>
              </li>
            </Rise>
          ))}
        </ol>
      </div>
    </section>
  );
}
