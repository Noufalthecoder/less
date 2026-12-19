"use client";

import { motion, type MotionValue, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

/** Curves measured from the reference (see docs/landing-animation-breakdown.md). */
export const EASE_OUT = [0.2, 0.7, 0.2, 1] as const;
export const EASE_MOVE = [0.6, 0, 0.2, 1] as const;
export const EASE_POP = [0.3, 1.6, 0.5, 1] as const;

/** Map part of a scene's progress onto 0..1 (clamped). */
export function useSeg(p: MotionValue<number>, from: number, to: number) {
  return useTransform(p, [from, to], [0, 1], { clamp: true });
}

/**
 * A pinned scene: a tall wrapper with a sticky, full-viewport stage, and scroll progress (0..1) measured against it.
 * The pinned stage is desktop-only and skipped under reduced motion; `fallback` is the stacked, static layout
 * rendered instead. Keep ids and form fields out of both, since both live in the DOM.
 */
export function Scene({
  screens,
  stage: Stage,
  fallback,
  className,
  stageClassName,
}: {
  screens: number;
  stage: React.ComponentType<{ p: MotionValue<number> }>;
  fallback: React.ReactNode;
  className?: string;
  stageClassName?: string;
}) {
  const reduce = useReduceMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  if (reduce) return <div className={className}>{fallback}</div>;
  return (
    <div className={className}>
      <div ref={ref} data-scene className="relative hidden lg:block" style={{ height: `${screens * 100}svh` }}>
        <div className={cn("sticky top-0 h-svh overflow-hidden", stageClassName)}>
          <Stage p={scrollYProgress} />
        </div>
      </div>
      <div className="lg:hidden">{fallback}</div>
    </div>
  );
}

/** Scroll so that the nearest pinned scene around `el` sits at progress `t`. */
export function scrollSceneTo(el: Element | null, t: number) {
  const scene = el?.closest<HTMLElement>("[data-scene]");
  if (!scene) return;
  const top = scene.getBoundingClientRect().top + window.scrollY;
  const y = top + t * (scene.offsetHeight - window.innerHeight);
  const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;
  if (lenis) lenis.scrollTo(y, { duration: 1.1 });
  else window.scrollTo({ top: y, behavior: "smooth" });
}

/** The accent "thread": a hairline that grows with `grow` (0..1) and carries a pulsing dot at its tip. */
export function Thread({
  grow,
  className,
  dot = true,
  dark,
}: {
  grow: MotionValue<number>;
  className?: string;
  dot?: boolean;
  dark?: boolean;
}) {
  const top = useTransform(grow, (g) => `${g * 100}%`);
  return (
    <div aria-hidden className={cn("pointer-events-none absolute w-px", className)}>
      <motion.div className="absolute inset-x-0 top-0 origin-top bg-lp-accent" style={{ height: top }} />
      {dot && (
        <motion.span className="absolute left-1/2 -ml-[3.5px] -mt-[3.5px] block size-[7px]" style={{ top }}>
          <span className="lp-pulse absolute inset-0 rounded-full bg-lp-accent" />
          <span className={cn("absolute inset-0 rounded-full bg-lp-accent", dark ? "ring-4 ring-lp-dark" : "ring-4 ring-lp-canvas")} />
        </motion.span>
      )}
    </div>
  );
}
