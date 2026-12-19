"use client";

import { motion } from "motion/react";

import { cn } from "@/lib/utils";

import { EASE, Eyebrow, Glow, Reveal, SplitHeadline } from "../motion";
import { roleById, TINT, type Tint } from "../roles";
import { useLiveLoop, useReduceMotion } from "./parts/hooks";
import { CONTAINER, HEADLINE, MonoTag } from "./parts/primitives";
import { Stage } from "./parts/Stage";

const W = 1240;
const H = 760;
const C = { x: 640, y: 400 };

interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  tint: Tint;
  roleId: string;
  via: string;
  r: number;
}

const PEOPLE: Node[] = [
  { id: "ceo", label: "CEO", roleId: "ceo", x: 150, y: 150, tint: "butter", via: "requirements", r: 46 },
  { id: "cto", label: "CTO", roleId: "cto", x: 90, y: 470, tint: "cream", via: "evidence", r: 40 },
  { id: "cfo", label: "CFO", roleId: "cfo", x: 330, y: 680, tint: "blush", via: "evidence", r: 42 },
  { id: "product", label: "Product", roleId: "pm", x: 1110, y: 140, tint: "rose", via: "questions", r: 48 },
  { id: "ops", label: "Operations", roleId: "ops", x: 1150, y: 600, tint: "peach", via: "decisions", r: 44 },
];

const CONCEPTS = [
  { id: "requirements", label: "Requirements", x: 380, y: 230 },
  { id: "evidence", label: "Evidence", x: 330, y: 520 },
  { id: "questions", label: "Questions", x: 900, y: 230 },
  { id: "decisions", label: "Decisions", x: 930, y: 560 },
];

function curve(ax: number, ay: number, bx: number, by: number, bend = 0.35) {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const dx = bx - ax;
  const dy = by - ay;
  // perpendicular offset for an organic arc
  const ox = -dy * bend * 0.5;
  const oy = dx * bend * 0.5;
  return `M ${ax} ${ay} Q ${mx + ox} ${my + oy} ${bx} ${by}`;
}

const PATHS = [
  ...PEOPLE.map((p, i) => {
    const c = CONCEPTS.find((k) => k.id === p.via)!;
    return { id: `p-${p.id}`, d: curve(p.x, p.y, c.x, c.y, i % 2 ? 0.5 : -0.5), color: TINT[p.tint].hex, delay: 0.2 + i * 0.1 };
  }),
  ...CONCEPTS.map((c, i) => ({ id: `c-${c.id}`, d: curve(c.x, c.y, C.x, C.y, i % 2 ? -0.4 : 0.4), color: "#FF6A3D", delay: 0.9 + i * 0.1 })),
  // a few secondary threads: perspectives touch more than one concept
  { id: "x1", d: curve(150, 150, 900, 230, -0.12), color: "#F6A98E", delay: 1.2 },
  { id: "x2", d: curve(330, 680, 930, 560, 0.2), color: "#F2B65A", delay: 1.3 },
  { id: "x3", d: curve(1110, 140, 380, 230, 0.1), color: "#FFD9CC", delay: 1.4 },
];

export function Collective() {
  return (
    <section id="collective" aria-labelledby="collective-title" className="relative overflow-hidden bg-white py-28 md:py-40">
      <Glow className="top-1/3 left-1/2 h-[760px] w-[760px] -translate-x-1/2" color="rgba(255,214,140,0.3)" />
      <div className={CONTAINER}>
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <Eyebrow index="06">Collective intelligence</Eyebrow>
            <div id="collective-title">
              <SplitHeadline lines={["Different perspectives.", "One shared understanding."]} className={HEADLINE} />
            </div>
          </div>
          <Reveal className="lg:col-span-4 lg:pb-3" delay={0.15}>
            <p className="max-w-sm text-lg leading-relaxed text-lx-muted lg:ml-auto">
              Every reader’s questions, evidence and decisions flow back into one record your whole buying group can trust.
            </p>
          </Reveal>
        </div>

        <div className="mt-12 hidden md:block">
          <Field />
        </div>
        <MobileFlow />
      </div>
    </section>
  );
}

function Field() {
  const [ref, live, reduce] = useLiveLoop<HTMLDivElement>("-10% 0px");
  return (
    <div ref={ref}>
      <Stage width={W} height={H}>
        <svg aria-hidden className="absolute inset-0" width={W} height={H} fill="none">
          <defs>
            <radialGradient id="col-core" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.35" stopColor="#FFEFC9" />
              <stop offset="0.7" stopColor="#F9C1A6" stopOpacity="0.55" />
              <stop offset="1" stopColor="#F6A98E" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* faint contour rings — generative backdrop */}
          {[120, 190, 270, 360].map((r, i) => (
            <ellipse key={r} cx={C.x} cy={C.y} rx={r * 1.25} ry={r} stroke="#EB5027" strokeOpacity={0.07 - i * 0.012} strokeDasharray={i % 2 ? "2 8" : undefined} />
          ))}
          {PATHS.map((p, i) => (
            <g key={p.id}>
              <motion.path
                d={p.d}
                stroke={p.color}
                strokeWidth={p.id.startsWith("x") ? 1 : 1.6}
                strokeOpacity={p.id.startsWith("x") ? 0.55 : 0.9}
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true, margin: "-15%" }}
                transition={{ duration: 1.6, ease: EASE, delay: p.delay }}
              />
              {live && (
                <circle r={p.id.startsWith("x") ? 2 : 3} fill={p.id.startsWith("c-") ? "#EB5027" : p.color}>
                  <animateMotion dur={`${5 + (i % 4) * 1.3}s`} begin={`${2 + i * 0.35}s`} repeatCount="indefinite" path={p.d} />
                </circle>
              )}
            </g>
          ))}
        </svg>

        {/* central shared-understanding form */}
        <div className="absolute" style={{ left: C.x, top: C.y }}>
          <motion.div
            aria-hidden
            className="absolute -translate-x-1/2 -translate-y-1/2"
            animate={live ? { scale: [1, 1.05, 1] } : undefined}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="relative size-[300px]">
              <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_200deg,#FFD9CC,#F6A98E,#FFE9A8,#FFF4D9,#FFE7D6,#FFD9CC)] opacity-70 blur-2xl" />
              <svg viewBox="0 0 300 300" className="absolute inset-0">
                <circle cx="150" cy="150" r="140" fill="url(#col-core)" />
              </svg>
              <motion.div
                className="absolute inset-6 rounded-full border border-white/80"
                animate={live ? { rotate: 360 } : undefined}
                transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
                style={{ borderStyle: "dashed" }}
              />
              <div className="absolute inset-14 rounded-full bg-white/70 shadow-[inset_0_0_40px_rgba(235,80,39,0.15),0_20px_60px_-20px_rgba(235,80,39,0.5)] backdrop-blur-sm" />
            </div>
          </motion.div>
          <div className="absolute w-[200px] -translate-x-1/2 -translate-y-1/2 text-center">
            <MonoTag className="text-lx-accent-ink">Converged</MonoTag>
            <p className="mt-2 text-[26px] leading-[1] font-semibold tracking-[-0.04em] text-lx-ink">
              Shared
              <br />
              understanding
            </p>
          </div>
        </div>

        {/* concept labels */}
        {CONCEPTS.map((c, i) => (
          <motion.div
            key={c.id}
            className="absolute"
            style={{ left: c.x, top: c.y }}
            initial={reduce ? false : { opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.8 + i * 0.1 }}
          >
            <div className="flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-white/90 py-2 pr-4 pl-2.5 shadow-[0_0_0_1px_rgba(240,230,210,1),0_14px_30px_-16px_rgba(120,56,20,0.35)] backdrop-blur">
              <span className="size-2 rounded-full bg-lx-accent" />
              <span className="text-[14px] font-medium tracking-[-0.01em] text-lx-ink">{c.label}</span>
            </div>
          </motion.div>
        ))}

        {/* stakeholder bubbles */}
        {PEOPLE.map((p, i) => {
          const role = roleById(p.roleId);
          const Icon = role.icon;
          const t = TINT[p.tint];
          return (
            <motion.div
              key={p.id}
              className="absolute"
              style={{ left: p.x, top: p.y }}
              initial={reduce ? false : { opacity: 0, scale: 0.6 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: EASE, delay: i * 0.08 }}
            >
              <motion.div
                animate={live ? { y: [0, -8, 0], x: [0, i % 2 ? 4 : -4, 0] } : undefined}
                transition={{ duration: 7 + i, repeat: Infinity, ease: "easeInOut" }}
                className="group -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  className={cn("grid place-items-center rounded-full transition-transform duration-500 group-hover:scale-105", t.bg, t.glow)}
                  style={{ width: p.r * 2, height: p.r * 2 }}
                >
                  <Icon className={cn("size-5", t.ink)} strokeWidth={1.6} aria-hidden />
                </div>
                <p className="mt-2.5 text-center text-[13px] font-semibold tracking-[-0.01em] text-lx-ink">{p.label}</p>
              </motion.div>
            </motion.div>
          );
        })}

        <div className="absolute bottom-0 left-0">
          <MonoTag>In / five perspectives</MonoTag>
        </div>
        <div className="absolute right-0 bottom-0">
          <MonoTag>Out / one decision record</MonoTag>
        </div>
      </Stage>
      <ul className="sr-only">
        {PEOPLE.map((p) => (
          <li key={p.id}>{p.label}</li>
        ))}
        {CONCEPTS.map((c) => (
          <li key={c.id}>{c.label}</li>
        ))}
        <li>Shared understanding</li>
      </ul>
    </div>
  );
}

function MobileFlow() {
  const reduce = useReduceMotion();
  return (
    <div className="mt-14 md:hidden" aria-hidden>
      <div className="flex flex-wrap justify-center gap-2.5">
        {PEOPLE.map((p) => {
          const r = roleById(p.roleId);
          const Icon = r.icon;
          return (
            <span key={p.id} className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium", TINT[p.tint].bg)}>
              <Icon className={cn("size-3.5", TINT[p.tint].ink)} aria-hidden />
              {p.label}
            </span>
          );
        })}
      </div>
      <FlowLine reduce={reduce} />
      <div className="flex flex-wrap justify-center gap-2">
        {CONCEPTS.map((c) => (
          <span key={c.id} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] shadow-[0_0_0_1px_rgba(240,230,210,1)]">
            <span className="size-1.5 rounded-full bg-lx-accent" />
            {c.label}
          </span>
        ))}
      </div>
      <FlowLine reduce={reduce} />
      <div className="relative mx-auto grid size-56 place-items-center">
        <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_200deg,#FFD9CC,#F6A98E,#FFE9A8,#FFF4D9,#FFE7D6,#FFD9CC)] opacity-60 blur-2xl" />
        <div className="absolute inset-8 rounded-full bg-white/75 shadow-[0_20px_60px_-20px_rgba(235,80,39,0.5)]" />
        <p className="relative text-center text-xl leading-tight font-semibold tracking-[-0.03em]">
          Shared
          <br />
          understanding
        </p>
      </div>
    </div>
  );
}

function FlowLine({ reduce }: { reduce: boolean }) {
  return (
    <svg viewBox="0 0 40 64" className="mx-auto my-3 h-16 w-10" fill="none">
      <motion.path
        d="M20 0 C 6 20, 34 40, 20 64"
        stroke="#FF6A3D"
        strokeOpacity=".6"
        strokeWidth="1.4"
        initial={reduce ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease: EASE }}
      />
    </svg>
  );
}
