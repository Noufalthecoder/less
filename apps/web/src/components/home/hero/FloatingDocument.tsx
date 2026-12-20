"use client";

import { motion } from "motion/react";

import { cn } from "@/lib/utils";

import { LessMark } from "../brand/LessMark";
import { EASE, useReduceMotion } from "../motion";

/** Skeleton text line. */
function Line({ w, className }: { w: string; className?: string }) {
  return <span className={cn("block h-[0.42em] rounded-full bg-[#E2E4EC]", className)} style={{ width: w }} />;
}

/**
 * The single source: an "Enterprise SaaS Proposal" rendered as layered paper with a soft perspective tilt.
 * Sized in em so the whole stage scales from one font-size.
 */
export function FloatingDocument({ active, play }: { active: boolean; play: boolean }) {
  const reduce = useReduceMotion();
  return (
    <motion.div
      className="relative w-[18.5em] [perspective:1400px]"
      initial={reduce ? false : { opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 1.2, ease: EASE, delay: 0.25 }}
    >
      {/* warm bloom beneath */}
      <div aria-hidden className="absolute -inset-x-[3em] -bottom-[3.5em] h-[9em] rounded-full bg-[radial-gradient(closest-side,rgba(235,80,39,0.32),transparent)] blur-2xl" />
      <motion.div
        className="relative [transform-style:preserve-3d]"
        animate={reduce || !play ? undefined : { y: [0, -9, 0], rotateZ: [-1.2, -0.4, -1.2] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        style={{ rotateX: 9, rotateY: -13, rotateZ: -1.2 }}
      >
        {/* back sheets */}
        <div aria-hidden className="absolute inset-0 translate-x-[1.5em] translate-y-[1.1em] rotate-[5deg] rounded-[1.1em] border border-white/70 bg-gradient-to-br from-lx-blush/60 to-lx-peach/70 shadow-[0_20px_50px_-20px_rgba(235,80,39,0.25)]" />
        <div aria-hidden className="absolute inset-0 translate-x-[0.75em] translate-y-[0.55em] rotate-[2.4deg] rounded-[1.1em] border border-white/80 bg-gradient-to-br from-lx-cream to-lx-butter/80" />

        {/* front sheet */}
        <div
          className={cn(
            "relative overflow-hidden rounded-[1.1em] border bg-white px-[1.35em] pt-[1.2em] pb-[1.35em] transition-[box-shadow,border-color] duration-500",
            active
              ? "border-lx-coral/70 shadow-[0_40px_90px_-30px_rgba(235,80,39,0.55),0_0_0_6px_rgba(255,214,140,0.18)]"
              : "border-lx-line shadow-[0_40px_80px_-32px_rgba(120,56,20,0.38),0_2px_6px_rgba(10,37,64,0.04)]",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-[0.4em] rounded-full bg-lx-cream px-[0.6em] py-[0.25em] font-mono text-[0.58em] tracking-[0.14em] text-lx-accent-ink uppercase">
              <LessMark className="text-[1.25em]" /> Source
            </span>
            <span className="font-mono text-[0.56em] tracking-[0.12em] text-lx-muted uppercase">PDF · 24 pp</span>
          </div>

          <p className="mt-[1.1em] text-[1.32em] leading-[1.05] font-semibold tracking-[-0.03em] text-lx-ink">
            Enterprise SaaS
            <br />
            Proposal
          </p>
          <p className="mt-[0.45em] font-mono text-[0.56em] tracking-[0.1em] text-lx-muted uppercase">v3.2 · Final draft</p>

          <div className="mt-[1.1em] space-y-[0.45em]">
            <Line w="100%" />
            <Line w="92%" />
            <Line w="64%" />
          </div>

          {/* tiny chart */}
          <div className="mt-[1em] flex items-end gap-[0.9em] rounded-[0.7em] bg-lx-canvas px-[0.8em] pt-[0.7em] pb-[0.55em]">
            <svg viewBox="0 0 120 44" className="h-[2.9em] w-[60%]" aria-hidden>
              <defs>
                <linearGradient id="doc-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#3CC6D9" stopOpacity="0.28" />
                  <stop offset="1" stopColor="#3CC6D9" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 38 C 18 34, 26 30, 40 27 S 66 24, 78 16 S 104 8, 120 4 L120 44 L0 44 Z" fill="url(#doc-area)" />
              <path d="M0 38 C 18 34, 26 30, 40 27 S 66 24, 78 16 S 104 8, 120 4" fill="none" stroke="#0F9AB3" strokeWidth="2" strokeLinecap="round" />
              <circle cx="120" cy="4" r="3" fill="#0F9AB3" />
            </svg>
            <div className="flex flex-1 items-end justify-end gap-[0.25em]">
              {[38, 56, 44, 72, 90].map((h, i) => (
                <span key={i} className={cn("w-[0.42em] rounded-full", i === 4 ? "bg-lx-accent-bright" : "bg-lx-coral/55")} style={{ height: `${h * 0.03}em` }} />
              ))}
            </div>
          </div>

          <div className="mt-[1em] space-y-[0.45em]">
            <Line w="86%" />
            <Line w="72%" />
          </div>

          {/* highlighted pricing line */}
          <div className="relative mt-[0.95em] flex items-center justify-between rounded-[0.5em] px-[0.6em] py-[0.42em]">
            <motion.span
              aria-hidden
              className="absolute inset-0 origin-left rounded-[0.5em] bg-gradient-to-r from-lx-cream via-[#E3E5ED] to-lx-blush/45"
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.1, ease: EASE, delay: 1.6 }}
            />
            <span className="relative text-[0.66em] font-medium text-lx-ink">Annual platform fee</span>
            <span className="relative font-mono text-[0.66em] font-medium text-lx-accent-ink">$148,000</span>
          </div>

          <div className="mt-[0.8em] space-y-[0.45em]">
            <Line w="95%" />
            <Line w="58%" />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
