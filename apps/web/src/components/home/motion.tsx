"use client";

import { motion, type Variants } from "motion/react";
import { type ReactNode, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

export const EASE = [0.22, 1, 0.36, 1] as const;

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (cb: () => void) => {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(REDUCE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/**
 * Hydration-safe reduced-motion preference: false on the server and during hydration,
 * then the real user preference (avoids SSR/client markup mismatches that motion's
 * `useReducedMotion` causes, since it reads matchMedia during the first client render).
 */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduce,
    () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
}

/** Fade + rise when scrolled into view. Static when reduced motion is requested. */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: "div" | "section" | "li" | "span";
}) {
  const reduce = useReduceMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </Comp>
  );
}

const lineV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const wordV: Variants = {
  hidden: { y: "110%", opacity: 0 },
  show: { y: "0%", opacity: 1, transition: { duration: 0.9, ease: EASE } },
};

/**
 * Editorial headline revealed word by word. Pass lines as an array to control line breaks.
 * Renders a real heading element with the full text for screen readers.
 */
export function SplitHeadline({
  lines,
  as: Tag = "h2",
  className,
  inView = true,
}: {
  lines: string[];
  as?: "h1" | "h2" | "h3";
  className?: string;
  /** true: animate on scroll into view; false: animate on mount (hero). */
  inView?: boolean;
}) {
  const reduce = useReduceMotion();
  const trigger = inView
    ? { whileInView: "show" as const, viewport: { once: true, margin: "-60px" } }
    : { animate: "show" as const };
  return (
    <Tag className={cn("text-lx-ink", className)} aria-label={lines.join(" ")}>
      <motion.span aria-hidden className="block" initial={reduce ? false : "hidden"} variants={lineV} {...trigger}>
        {lines.map((line, li) => (
          <span key={li} className="block">
            {line.split(" ").map((w, wi) => (
              <span key={wi} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                <motion.span className="inline-block" variants={wordV}>
                  {w}
                  {wi < line.split(" ").length - 1 ? "\u00a0" : ""}
                </motion.span>
              </span>
            ))}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}

/** Small mono eyebrow label above section headlines, e.g. "01 — Understand". */
export function Eyebrow({ index, children, className }: { index: string; children: ReactNode; className?: string }) {
  return (
    <p className={cn("mb-6 flex items-center gap-3 font-mono text-xs tracking-[0.18em] text-lx-accent-ink uppercase", className)}>
      <span className="text-lx-coral">{index}</span>
      <span aria-hidden className="h-px w-8 bg-lx-coral/60" />
      {children}
    </p>
  );
}

/** Soft ambient warm glow, absolutely positioned. Slowly drifts unless reduced motion. */
export function Glow({ className, color = "rgba(255,214,140,0.45)" }: { className?: string; color?: string }) {
  const reduce = useReduceMotion();
  return (
    <motion.div
      aria-hidden
      className={cn("pointer-events-none absolute rounded-full blur-3xl", className)}
      style={{ background: `radial-gradient(closest-side, ${color}, transparent)` }}
      animate={reduce ? undefined : { x: [0, 30, -20, 0], y: [0, -20, 15, 0], scale: [1, 1.06, 0.97, 1] }}
      transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}
