"use client";

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

import { LessMark } from "../brand/LessMark";
import { EASE } from "../motion";

/** Skeleton text line. */
function Line({ w, className }: { w: string; className?: string }) {
  return <span className={cn("block h-[0.42em] rounded-full bg-[#EAE5F4]", className)} style={{ width: w }} />;
}

/**
 * The single source: an "Enterprise SaaS Proposal" rendered as layered paper with a soft perspective tilt.
 * Sized in em so the whole stage scales from one font-size.
 */
export function FloatingDocument({ active, play }: { active: boolean; play: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="relative w-[18.5em] [perspective:1400px]"
      initial={reduce ? false : { opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 1.2, ease: EASE, delay: 0.25 }}
    >
      {/* violet bloom beneath */}
      <div aria-hidden className="absolute -inset-x-[3em] -bottom-[3.5em] h-[9em] rounded-full bg-[radial-gradient(closest-side,rgba(139,92,246,0.32),transparent)] blur-2xl" />
      <motion.div
        className="relative [transform-style:preserve-3d]"
        animate={reduce || !play ? undefined : { y: [0, -9, 0], rotateZ: [-1.2, -0.4, -1.2] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        style={{ rotateX: 9, rotateY: -13, rotateZ: -1.2 }}
      >
        {/* back sheets */}
        <div aria-hidden className="absolute inset-0 translate-x-[1.5em] translate-y-[1.1em] rotate-[5deg] rounded-[1.1em] border border-white/70 bg-gradient-to-br from-lx-pink/60 to-lx-peach/70 shadow-[0_20px_50px_-20px_rgba(124,58,237,0.25)]" />
        <div aria-hidden className="absolute inset-0 translate-x-[0.75em] translate-y-[0.55em] rotate-[2.4deg] rounded-[1.1em] border border-white/80 bg-gradient-to-br from-lx-lavender to-lx-sky/80" />

        {/* front sheet */}
        <div
          className={cn(
            "relative overflow-hidden rounded-[1.1em] border bg-white px-[1.35em] pt-[1.2em] pb-[1.35em] transition-[box-shadow,border-color] duration-500",
            active
              ? "border-lx-lilac/70 shadow-[0_40px_90px_-30px_rgba(124,58,237,0.55),0_0_0_6px_rgba(185,162,255,0.18)]"
              : "border-lx-line shadow-[0_40px_80px_-32px_rgba(76,29,149,0.38),0_2px_6px_rgba(33,26,53,0.04)]",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-[0.4em] rounded-full bg-lx-lavender px-[0.6em] py-[0.25em] font-mono text-[0.58em] tracking-[0.14em] text-lx-violet uppercase">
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
                  <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.28" />
                  <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 38 C 18 34, 26 30, 40 27 S 66 24, 78 16 S 104 8, 120 4 L120 44 L0 44 Z" fill="url(#doc-area)" />
              <path d="M0 38 C 18 34, 26 30, 40 27 S 66 24, 78 16 S 104 8, 120 4" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" />
              <circle cx="120" cy="4" r="3" fill="#7C3AED" />
            </svg>
            <div className="flex flex-1 items-end justify-end gap-[0.25em]">
              {[38, 56, 44, 72, 90].map((h, i) => (
                <span key={i} className={cn("w-[0.42em] rounded-full", i === 4 ? "bg-lx-violet-bright" : "bg-lx-lilac/55")} style={{ height: `${h * 0.03}em` }} />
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
              className="absolute inset-0 origin-left rounded-[0.5em] bg-gradient-to-r from-lx-lavender via-[#EFE6FF] to-lx-pink/45"
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.1, ease: EASE, delay: 1.6 }}
            />
            <span className="relative text-[0.66em] font-medium text-lx-ink">Annual platform fee</span>
            <span className="relative font-mono text-[0.66em] font-medium text-lx-violet">$148,000</span>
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
