"use client";

import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { BookOpenCheck, CircleDashed, Compass, Lightbulb, ListChecks, type LucideIcon } from "lucide-react";
import { useRef } from "react";

import { cn } from "@/lib/utils";

import { EASE, Eyebrow, Glow, Reveal, SplitHeadline } from "../motion";
import { useLiveLoop, useReduceMotion } from "./parts/hooks";
import { CONTAINER, HEADLINE, MonoTag, Paper, SkeletonLines } from "./parts/primitives";
import { Stage } from "./parts/Stage";

interface Insight {
  id: string;
  label: string;
  example: string;
  icon: LucideIcon;
  /** highlight colour on the page */
  mark: string;
  dot: string;
  /** y of the highlighted passage on the paper (stage px) */
  y: number;
  /** chip anchor in stage px */
  cx: number;
  cy: number;
  dashed?: boolean;
}

const INSIGHTS: Insight[] = [
  { id: "evidence", label: "Source Evidence", example: "p.7 · Pricing, row 2", icon: BookOpenCheck, mark: "#E6E8EF", dot: "#5B5BD6", y: 222, cx: 742, cy: 92 },
  { id: "requirements", label: "Stakeholder Requirements", example: "CFO needs total cost over 3 years", icon: ListChecks, mark: "#FDE3DE", dot: "#D7261E", y: 306, cx: 828, cy: 214 },
  { id: "context", label: "Business Context", example: "Replacing a manual review process", icon: Compass, mark: "#DADDE7", dot: "#D99A1E", y: 390, cx: 716, cy: 336 },
  { id: "missing", label: "Missing Information", example: "Implementation timeline not stated", icon: CircleDashed, mark: "#E0E2EB", dot: "#F0A271", y: 476, cx: 806, cy: 476, dashed: true },
  { id: "insights", label: "Key Insights", example: "Pricing scales with seats", icon: Lightbulb, mark: "#DFE1FB", dot: "#C98A12", y: 560, cx: 734, cy: 580 },
];

const PAPER = { x: 96, y: 64, w: 420, h: 590 };
const STAGE_W = 1200;
const STAGE_H = 700;

export function Understand() {
  return (
    <section id="understand" aria-labelledby="understand-title" className="relative overflow-hidden py-28 md:py-40">
      <Glow className="top-40 -left-40 h-[520px] w-[520px]" />
      <Glow className="right-[-10%] bottom-10 h-[440px] w-[540px]" color="rgba(255,233,168,0.8)" />
      <div className={CONTAINER}>
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <Eyebrow index="01">Understand</Eyebrow>
            <div id="understand-title">
              <SplitHeadline lines={["Your documents hold", "more than words."]} className={HEADLINE} />
            </div>
          </div>
          <Reveal className="lg:col-span-4 lg:pb-3" delay={0.15}>
            <p className="max-w-sm text-lg leading-relaxed text-lx-muted lg:ml-auto">
              LESS. understands the context, evidence, and intent behind every document.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 hidden md:block">
          <DesktopStage />
        </div>
        <MobileStack />
      </div>
    </section>
  );
}

function DesktopStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ["start end", "end start"] });
  const paperY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [40, -40]);
  const [loopRef, live] = useLiveLoop<HTMLDivElement>("-10% 0px");

  return (
    <div ref={stageRef}>
      <div ref={loopRef}>
        <Stage width={STAGE_W} height={STAGE_H}>
          {/* mono rails */}
          <div className="absolute top-0 left-[96px] flex items-center gap-3">
            <MonoTag>In / one document</MonoTag>
          </div>
          <div className="absolute top-0 right-[40px] flex items-center gap-3">
            <MonoTag>Out / structured understanding</MonoTag>
          </div>

          {/* back sheets */}
          <motion.div style={{ y: paperY }} className="absolute inset-0">
            <div
              aria-hidden
              className="absolute rounded-[18px] bg-white/70 shadow-[0_0_0_1px_rgba(240,230,210,0.9)]"
              style={{ left: PAPER.x + 26, top: PAPER.y + 18, width: PAPER.w, height: PAPER.h, rotate: "4deg" }}
            />
            <div
              aria-hidden
              className="absolute rounded-[18px] bg-white/80 shadow-[0_0_0_1px_rgba(240,230,210,0.9)]"
              style={{ left: PAPER.x - 14, top: PAPER.y + 10, width: PAPER.w, height: PAPER.h, rotate: "-2.5deg" }}
            />
          </motion.div>
          <div className="absolute" style={{ left: PAPER.x, top: PAPER.y }}>
            <Paper>
              <div style={{ width: PAPER.w, height: PAPER.h }} />
            </Paper>
          </div>

          {/* paper content, aligned to stage coordinates (static so connections stay pinned) */}
          <div className="absolute inset-0">
            <div className="absolute" style={{ left: PAPER.x + 40, top: PAPER.y + 38, width: PAPER.w - 80 }}>
              <div className="flex items-center justify-between">
                <MonoTag className="text-lx-accent-ink">Enterprise SaaS Proposal</MonoTag>
                <MonoTag>p.7</MonoTag>
              </div>
              <p className="mt-4 text-[20px] leading-tight font-semibold tracking-[-0.03em] text-lx-ink">
                Commercial terms &amp; delivery
              </p>
            </div>
            {INSIGHTS.map((ins, i) => (
              <PaperPassage key={ins.id} insight={ins} index={i} progress={scrollYProgress} reduce={reduce} />
            ))}
          </div>

          {/* connections */}
          <svg aria-hidden className="absolute inset-0" width={STAGE_W} height={STAGE_H} fill="none">
            <defs>
              <linearGradient id="und-line" gradientUnits="userSpaceOnUse" x1="500" y1="0" x2="860" y2="0">
                <stop offset="0" stopColor="#C9CBF5" stopOpacity="0.2" />
                <stop offset="1" stopColor="#5B5BD6" stopOpacity="0.7" />
              </linearGradient>
            </defs>
            {INSIGHTS.map((ins, i) => {
              const sx = PAPER.x + PAPER.w - 22;
              const d = `M ${sx} ${ins.y} C ${sx + 120} ${ins.y}, ${ins.cx - 140} ${ins.cy}, ${ins.cx - 6} ${ins.cy}`;
              return (
                <g key={ins.id}>
                  <motion.path
                    id={`und-path-${ins.id}`}
                    d={d}
                    stroke="url(#und-line)"
                    strokeWidth={1.2}
                    strokeDasharray={ins.dashed ? "3 5" : undefined}
                    initial={reduce ? false : ins.dashed ? { opacity: 0 } : { pathLength: 0, opacity: 0 }}
                    whileInView={ins.dashed ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, margin: "-120px" }}
                    transition={{ duration: 1.4, ease: EASE, delay: 0.3 + i * 0.12 }}
                  />
                  <circle cx={sx} cy={ins.y} r={3} fill="#5B5BD6" />
                  {live && (
                    <circle r={2.4} fill="#5B5BD6">
                      <animateMotion dur={`${4 + i * 0.6}s`} repeatCount="indefinite" path={d} begin={`${i * 0.7}s`} />
                    </circle>
                  )}
                </g>
              );
            })}
          </svg>

          {/* insight chips */}
          {INSIGHTS.map((ins, i) => (
            <InsightChip key={ins.id} insight={ins} index={i} reduce={reduce} />
          ))}

          <div className="absolute right-[40px] bottom-0 text-right">
            <MonoTag>5 signals · every one traced to a page</MonoTag>
          </div>
        </Stage>
      </div>
    </div>
  );
}

function PaperPassage({
  insight,
  index,
  progress,
  reduce,
}: {
  insight: Insight;
  index: number;
  progress: MotionValue<number>;
  reduce: boolean;
}) {
  const start = 0.18 + index * 0.035;
  const lift = useTransform(progress, [start, start + 0.18], reduce ? [0, 0] : [0, 150]);
  const fade = useTransform(progress, [start, start + 0.08, start + 0.2], reduce ? [0, 0, 0] : [0, 0.85, 0]);
  const left = PAPER.x + 40;
  const width = PAPER.w - 80;
  const markW = [78, 64, 86, 58, 72][index] ?? 70;
  return (
    <div className="absolute" style={{ left, top: insight.y - 30, width }}>
      <SkeletonLines widths={[100, 94]} />
      <div className="relative mt-[7px] h-[14px]">
        <div
          className={cn("absolute inset-y-0 left-0 rounded-[4px]", insight.dashed && "border border-dashed border-[#F0A271] bg-transparent")}
          style={{ width: `${markW}%`, background: insight.dashed ? "transparent" : insight.mark }}
        />
        {!insight.dashed && (
          <div className="absolute top-[4.5px] left-[6px] h-[5px] rounded-full bg-lx-ink/15" style={{ width: `${markW - 8}%` }} />
        )}
        {/* lifted copy drifting toward its insight */}
        <motion.div
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-[4px] shadow-[0_10px_24px_-10px_rgba(235,80,39,0.45)]"
          style={{ width: `${markW}%`, background: insight.dashed ? "#F2F3F7" : insight.mark, x: lift, y: -8, opacity: fade }}
        />
      </div>
      <SkeletonLines widths={[88, 97, 41]} className="mt-[7px]" />
    </div>
  );
}

function InsightChip({ insight, index, reduce }: { insight: Insight; index: number; reduce: boolean }) {
  const Icon = insight.icon;
  return (
    <motion.div
      className="group absolute"
      style={{ left: insight.cx, top: insight.cy - 34 }}
      initial={reduce ? false : { opacity: 0, x: -24, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-120px" }}
      transition={{ duration: 1, ease: EASE, delay: 0.7 + index * 0.12 }}
    >
      <motion.div
        animate={reduce ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 6 + index, repeat: Infinity, ease: "easeInOut", delay: index * 0.4 }}
        className="flex w-[330px] items-center gap-4 rounded-[20px] bg-white/85 py-3.5 pr-5 pl-3.5 shadow-[0_0_0_1px_rgba(240,230,210,0.9),0_24px_48px_-28px_rgba(120,56,20,0.4)] backdrop-blur-md transition-transform duration-500 group-hover:-translate-y-1"
      >
        <span
          className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", insight.dashed && "border border-dashed border-[#F0A271]")}
          style={{ background: insight.dashed ? "#F5F6F9" : insight.mark }}
        >
          <Icon className="size-[18px] text-lx-ink/80" strokeWidth={1.6} />
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold tracking-[-0.01em] text-lx-ink">{insight.label}</span>
          <span className="mt-1 block truncate font-mono text-[11px] text-lx-muted">{insight.example}</span>
        </span>
      </motion.div>
    </motion.div>
  );
}

function MobileStack() {
  return (
    <div className="mt-14 md:hidden">
      <Paper className="mx-auto max-w-sm p-6">
        <div className="flex items-center justify-between">
          <MonoTag className="text-lx-accent-ink">Enterprise SaaS Proposal</MonoTag>
          <MonoTag>p.7</MonoTag>
        </div>
        <SkeletonLines widths={[100, 92, 60]} className="mt-5" />
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {INSIGHTS.map((ins) => (
            <span key={ins.id} className="h-2.5 flex-1 rounded-full" style={{ background: ins.mark }} />
          ))}
        </div>
        <SkeletonLines widths={[96, 80]} className="mt-3" />
      </Paper>
      <div aria-hidden className="mx-auto h-10 w-px bg-gradient-to-b from-lx-coral/0 to-lx-accent/60" />
      <ul className="mx-auto max-w-sm space-y-3">
        {INSIGHTS.map((ins, i) => {
          const Icon = ins.icon;
          return (
            <Reveal as="li" key={ins.id} delay={i * 0.06} className="flex items-center gap-3 rounded-2xl bg-white/85 p-3 shadow-[0_0_0_1px_rgba(240,230,210,0.9)]">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: ins.mark }}>
                <Icon className="size-4 text-lx-ink/80" strokeWidth={1.6} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-lx-ink">{ins.label}</span>
                <span className="block font-mono text-[11px] text-lx-muted">{ins.example}</span>
              </span>
            </Reveal>
          );
        })}
      </ul>
    </div>
  );
}
