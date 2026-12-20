"use client";

import { motion, type MotionValue, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { block, Cluster, type G, Iso, MorphCube } from "./cubes";
import { Crop, Rise, SectionHead, WRAP } from "./parts";
import { Scene, Thread, useSeg } from "./scene";

const FLOW = ["Source files", "Extraction", "Structured knowledge", "Evidence retrieval", "Stakeholder experience", "Reader interaction", "Furrow AI insights"];
const DEPLOY = [
  { k: "Cloud workspace", d: "Managed authoring, publishing, and AI services." },
  { k: "Private deployment", d: "Controlled environment for organisations with stricter data requirements." },
  { k: "Model flexibility", d: "Hosted models, customer-provided keys, or local inference where supported." },
];

/* ---------------------------------------------------------------- the morph */

const S = 30;
const BLOCK = block(3);
const ACCENT = 13; // the centre cell: hidden inside the block, lifted out as the retrieved evidence
const rand = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** One path per cube: scattered → assembled block → evidence grid with one lifted cell → three stakeholder blocks. */
const PATHS: (G | null)[][] = BLOCK.map((cell, i) => {
  const half = (v: number) => Math.round(v * 2) / 2; // exact px values, so server and client render the same transform
  const scatter: G = [half(rand(i, 1) * 12 - 6), half(-6 - rand(i, 2) * 5), half(rand(i, 3) * 10 - 5)];
  if (i === ACCENT) return [null, cell, [0, 1.5, 0], null];
  const j = i < ACCENT ? i : i - 1;
  const grid: G | null = j < 25 ? [(j % 5) - 2, -1, Math.floor(j / 5) - 2] : null;
  const c = Math.floor(j / 8);
  const k = j % 8;
  const split: G | null = j < 24 ? [(k & 1) + (c - 1) * 3.5 - 0.5, ((k >> 1) & 1) - 0.5, ((k >> 2) & 1) + (c - 1) * 3.5 - 0.5] : null;
  return [scatter, cell, grid, split];
});
const STOPS = [0, 0.08, 0.2, 0.34, 0.46, 0.6, 0.72, 0.88];
const PICK = [0, 0, 1, 1, 2, 2, 3, 3];

const STATES = [
  { at: [0, 0.12], n: "01", t: FLOW[0]!, side: "left" },
  { at: [0.16, 0.38], n: "02 — 03", t: `${FLOW[1]} → ${FLOW[2]}`, side: "right" },
  { at: [0.42, 0.64], n: "04", t: FLOW[3]!, side: "left" },
  { at: [0.68, 0.9], n: "05", t: FLOW[4]!, side: "right" },
  { at: [0.9, 1], n: "06 — 07", t: `${FLOW[5]} → ${FLOW[6]}`, side: "left" },
] as const;

function StateLabel({ p, s }: { p: MotionValue<number>; s: (typeof STATES)[number] }) {
  const [a, b] = s.at;
  const o = useTransform(p, [a, a + 0.04, b - 0.04, b], [0, 1, 1, b >= 1 ? 1 : 0]);
  const y = useTransform(p, [a, a + 0.04], [14, 0]);
  return (
    <motion.div
      className={cn("absolute top-[46%] w-64", s.side === "left" ? "left-[14%]" : "right-[14%]")}
      style={{ opacity: o, y }}
    >
      <p className="font-mono text-xs tracking-[0.16em] text-lp-accent-soft">{s.n}</p>
      <p className="mt-2 text-2xl leading-tight font-medium tracking-[-0.03em] text-white">{s.t}</p>
    </motion.div>
  );
}

function Morph({ p }: { p: MotionValue<number> }) {
  const thread = useSeg(p, 0, 0.1);
  const split = useTransform(p, [0.74, 0.8, 0.9, 0.95], [0, 1, 1, 0]);
  return (
    <div className="relative h-full bg-lp-dark text-white">
      <div className="absolute top-0 left-1/2 h-[22%] w-px">
        <Thread grow={thread} className="inset-0" dark />
      </div>

      <div className="absolute top-[58%] left-1/2">
        <Iso className="top-0 left-0">
          {PATHS.map((path, i) => (
            <MorphCube key={i} p={p} stops={STOPS} path={PICK.map((k) => path[k] ?? null)} s={S} accent={i === ACCENT} />
          ))}
        </Iso>
      </div>

      {/* Edges between the three stakeholder blocks */}
      <motion.div aria-hidden className="absolute top-[58%] left-1/2 h-px w-[290px] -translate-x-1/2 bg-lp-accent" style={{ opacity: split }} />
      <motion.div className="absolute top-[70%] left-1/2 flex w-[400px] -translate-x-1/2 justify-between" style={{ opacity: split }}>
        {["CEO", "Product", "Engineering"].map((r) => (
          <span key={r} className="w-24 text-center font-mono text-[10px] tracking-[0.18em] text-white/70 uppercase">
            {r}
          </span>
        ))}
      </motion.div>

      {STATES.map((s) => (
        <StateLabel key={s.n} p={p} s={s} />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- drip and converge */

/** The light section above pulls down into a drop around the thread as the dark section arrives. */
function Drip() {
  const reduce = useReduceMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 15%"] });
  const d = useTransform(scrollYProgress, (q) => {
    const band = 90 * (1 - q);
    const dip = 150 * Math.sin(Math.PI * Math.min(1, q * 1.1));
    const cx = 500;
    return `M0 0 H1000 V${band} H${cx + 80} C${cx + 30} ${band} ${cx + 12} ${band + dip} ${cx} ${band + dip} C${cx - 12} ${band + dip} ${cx - 30} ${band} ${cx - 80} ${band} H0 Z`;
  });
  if (reduce) return null;
  return (
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[260px]">
      <svg className="size-full" viewBox="0 0 1000 260" preserveAspectRatio="none">
        <motion.path d={d} fill="#f5f4ef" />
      </svg>
    </div>
  );
}

/** Rays from the three deployment cards converge into one block under them. */
function Converge() {
  const reduce = useReduceMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 90%", "start 45%"] });
  const draw = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0, 1]);
  const lines = ["M16.6 0 C16.6 50, 50 40, 50 100", "M50 0 L50 100", "M83.3 0 C83.3 50, 50 40, 50 100"];
  return (
    <div ref={ref} aria-hidden className="relative hidden h-40 sm:block">
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {lines.map((l) => (
          <React.Fragment key={l}>
            <motion.path d={l} fill="none" stroke="#657765" strokeWidth={1} vectorEffect="non-scaling-stroke" style={{ pathLength: draw }} />
            <motion.path d={l} fill="none" stroke="#657765" strokeWidth={3} vectorEffect="non-scaling-stroke" className="lp-ray" style={{ opacity: draw }} />
          </React.Fragment>
        ))}
      </svg>
      <div className="absolute top-full left-1/2">
        <Iso className="top-6 left-0">
          <Cluster cells={block(2)} s={20} />
        </Iso>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- section */

export function Architecture() {
  const reduce = useReduceMotion();
  const rail = React.useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: rail, offset: ["start 75%", "end 55%"] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="architecture" className="relative scroll-mt-20 bg-lp-dark pb-24 text-white md:pb-32">
      <Drip />
      <div className={cn(WRAP, "relative pt-28 md:pt-40")}>
        <div aria-hidden className="pointer-events-none absolute top-24 left-1/2 hidden -translate-x-1/2 lg:block">
          {[180, 280, 380].map((r) => (
            <span key={r} className="absolute rounded-full border border-white/[0.06]" style={{ width: r * 2, height: r * 2, left: -r, top: -r + 120 }} />
          ))}
        </div>
        <SectionHead
          dark
          className="relative mx-auto text-center lg:[&_p]:mx-auto"
          eyebrow="Under the surface"
          title="Useful AI. Controlled by your content."
          lead="LESS. combines document understanding, retrieval, generation, and interaction around a governed source of truth."
        />
      </div>

      <Scene screens={5.5} stage={Morph} fallback={null} />

      <div className={WRAP}>
        <div className="mt-20 grid gap-12 lg:mt-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-[11px] tracking-[0.18em] text-white/50 uppercase">Conceptual flow</p>
            <ol ref={rail} className="relative mt-6 ml-2 space-y-6 pl-8">
              <span aria-hidden className="absolute top-1 bottom-1 left-0 w-px bg-lp-dark-line" />
              <motion.span aria-hidden className="absolute top-1 bottom-1 left-0 w-px origin-top bg-lp-accent" style={reduce ? undefined : { scaleY: fill }} />
              {FLOW.map((f, i) => (
                <Rise key={f} delay={i * 0.04} y={8}>
                  <li className="relative text-[1.05rem] text-white/90">
                    <span aria-hidden className="absolute top-2 -left-[2.2rem] size-2 -translate-x-px rounded-full bg-lp-accent ring-4 ring-lp-dark" />
                    <span className="mr-3 font-mono text-xs text-white/40">0{i + 1}</span>
                    {f}
                  </li>
                </Rise>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] tracking-[0.18em] text-white/50 uppercase">Deployment direction</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {DEPLOY.map((d, i) => (
                <Rise key={d.k} delay={i * 0.1}>
                  <Crop className="h-full text-white">
                    <div className="flex h-full min-h-[11rem] flex-col justify-between border border-lp-dark-line p-5">
                      <p className="text-xl leading-tight font-medium tracking-tight text-white">{d.k}</p>
                      <p className="mt-6 text-sm leading-6 text-white/60">{d.d}</p>
                    </div>
                  </Crop>
                </Rise>
              ))}
            </div>
            <Converge />
            <p className="mt-24 text-xs text-white/45">Local inference is hardware- and model-dependent.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
