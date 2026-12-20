"use client";

import { animate, motion, type MotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { block, type G, Iso, MorphCube } from "./cubes";
import { SectionHead, WRAP } from "./parts";
import { Scene } from "./scene";

const FLOW = ["Source files", "Extraction", "Structured knowledge", "Evidence retrieval", "Stakeholder experience", "Reader interaction", "Furrow AI insights"];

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

/** Where the drop lands: the top corner of the assembled block (block centre sits at 58%). */
const LAND = "calc(58% - 72px)";
const AQUA = "rgb(60 198 217";

/**
 * The thread falls from the section top, accelerating, and the drop hits the block just as its last cube snaps in (p = 0.2):
 * the drop squashes, the block dips, and rings spread across its top face. Scroll back up and it lifts off again.
 */
function Drop({ p, block }: { p: MotionValue<number>; block: React.RefObject<HTMLDivElement | null> }) {
  const fall = useTransform(p, [0.02, 0.2], [0, 1], { clamp: true, ease: (t) => t * t });
  const head = useTransform(fall, (g) => `${g * 100}%`);
  const stretch = useTransform(fall, [0, 0.8, 0.97, 1], [1, 1.6, 1.8, 1]);
  const lineO = useTransform(p, [0.36, 0.44], [1, 0.25]);
  const dotO = useTransform(p, [0.34, 0.39], [1, 0]);
  const squash = React.useRef<HTMLSpanElement>(null);
  const [hits, setHits] = React.useState(0);
  const [landed, setLanded] = React.useState(false);

  useMotionValueEvent(fall, "change", (g) => {
    if (g >= 1 && !landed) {
      setLanded(true);
      setHits((h) => h + 1);
      if (squash.current) animate(squash.current, { scaleX: [1, 1.7, 0.9, 1], scaleY: [1, 0.45, 1.15, 1] }, { duration: 0.5, ease: "easeOut" });
      if (block.current) animate(block.current, { y: [0, 9, -3, 0] }, { duration: 0.55, ease: "easeOut" });
    } else if (g < 0.97 && landed) setLanded(false);
  });

  return (
    <div aria-hidden className="pointer-events-none absolute top-0 left-1/2 z-10 w-0" style={{ height: LAND }}>
      {/* the thread */}
      <motion.div
        className="absolute top-0 -left-px w-[2px] rounded-full bg-gradient-to-b from-sea-aqua/0 via-sea-aqua/60 to-sea-aqua"
        style={{ height: head, opacity: lineO, boxShadow: `0 0 12px 1px ${AQUA} / 0.55)` }}
      />
      {/* the drop: its bottom edge rides the thread tip, so it touches the block exactly on landing */}
      <motion.div className="absolute left-0" style={{ top: head, opacity: dotO }}>
        <span ref={squash} className="absolute bottom-0 -left-[9px] block size-[18px] origin-bottom">
          <motion.span
            className="absolute inset-0 origin-bottom rounded-full bg-sea-aqua"
            style={{ scaleY: stretch, boxShadow: `0 0 0 4px ${AQUA} / 0.18), 0 0 26px 8px ${AQUA} / 0.5)` }}
          />
          <span className="absolute top-[4px] left-[5px] size-[5px] rounded-full bg-white/80" />
        </span>
        {landed && (
          <motion.span
            className="absolute -left-[18px] -top-[9px] h-[18px] w-[36px] rounded-[50%] border border-sea-aqua"
            initial={{ scale: 0.6, opacity: 0.7 }}
            animate={{ scale: 2.4, opacity: 0 }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
          />
        )}
      </motion.div>
      {/* impact: a flash and three rings lying flat on the block's top face */}
      <div className="absolute top-full left-0">
        {hits > 0 && (
          <React.Fragment key={hits}>
            <motion.span
              className="absolute -left-[40px] -top-[20px] h-[40px] w-[80px] rounded-[50%]"
              style={{ background: `radial-gradient(closest-side, ${AQUA} / 0.9), ${AQUA} / 0))` }}
              initial={{ scale: 0.3, opacity: 1 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="absolute -left-[30px] -top-[15px] h-[30px] w-[60px] rounded-[50%] border-2 border-sea-aqua"
                initial={{ scale: 0.2, opacity: 0.95 }}
                animate={{ scale: 4.2 + i, opacity: 0 }}
                transition={{ duration: 1.1, delay: i * 0.14, ease: [0.2, 0.7, 0.3, 1] }}
              />
            ))}
          </React.Fragment>
        )}
      </div>
    </div>
  );
}

function Morph({ p }: { p: MotionValue<number> }) {
  const split = useTransform(p, [0.74, 0.8, 0.9, 0.95], [0, 1, 1, 0]);
  const block = React.useRef<HTMLDivElement>(null);
  return (
    <div className="relative h-full bg-lp-dark text-white">
      <Drop p={p} block={block} />

      <div ref={block} className="absolute top-[58%] left-1/2">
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
        <motion.path d={d} fill="#ffffff" />
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------- section */

export function Architecture() {
  return (
    <section id="architecture" className="relative scroll-mt-20 bg-lp-dark pb-10 text-white">
      <Drip />
      <div className={cn(WRAP, "relative pt-28 md:pt-40")}>
        <div aria-hidden className="pointer-events-none absolute top-24 left-1/2 hidden -translate-x-1/2 lg:block">
          {[180, 280, 380].map((r) => (
            <span key={r} className="absolute rounded-full border border-white/[0.06]" style={{ width: r * 2, height: r * 2, left: -r, top: -r + 120 }} />
          ))}
        </div>
        <SectionHead dark className="relative mx-auto text-center lg:[&_p]:mx-auto" eyebrow="Under the surface" title="Useful AI. Controlled by your content." />
      </div>

      <Scene screens={3.2} stage={Morph} fallback={null} />
    </section>
  );
}
