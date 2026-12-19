"use client";

import { motion, type Variants } from "motion/react";

import { cn } from "@/lib/utils";

import { EASE, useReduceMotion } from "../motion";

export interface HeadlineLine {
  text: string;
  /** Extra classes for this line, e.g. responsive indents (`md:pl-[1.2em]`). */
  className?: string;
}

const containerV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } } };
const wordV: Variants = {
  hidden: { y: "105%", opacity: 0 },
  show: { y: "0%", opacity: 1, transition: { duration: 1, ease: EASE } },
};
const dotV: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.6, ease: EASE, delay: 0.25 } },
};

/**
 * Magazine-style headline: per-line indents, word-by-word reveal, and an orange-red terminal period
 * (the brand's "point of clarity"). Same motion vocabulary as SplitHeadline in ../motion.
 * A trailing "." on any line is rendered in the accent colour.
 */
export function EditorialHeadline({
  lines,
  as: Tag = "h2",
  className,
  dotClassName = "text-lx-accent",
  inView = true,
}: {
  lines: HeadlineLine[];
  as?: "h1" | "h2";
  className?: string;
  /** Colour classes for the terminal period (defaults to the accent). */
  dotClassName?: string;
  inView?: boolean;
}) {
  const reduce = useReduceMotion();
  const trigger = inView
    ? { whileInView: "show" as const, viewport: { once: true, margin: "-60px" } }
    : { animate: "show" as const };
  return (
    <Tag className={cn("text-lx-ink", className)} aria-label={lines.map((l) => l.text).join(" ")}>
      <motion.span aria-hidden className="block" initial={reduce ? false : "hidden"} variants={containerV} {...trigger}>
        {lines.map((line, li) => {
          const words = line.text.split(" ");
          return (
            <span key={li} className={cn("block whitespace-nowrap", line.className)}>
              {words.map((w, wi) => {
                const last = wi === words.length - 1;
                const hasDot = last && w.endsWith(".");
                const body = hasDot ? w.slice(0, -1) : w;
                return (
                  <span key={wi} className="inline-block overflow-hidden pb-[0.1em] align-bottom">
                    <motion.span className="relative inline-block" variants={wordV}>
                      {body}
                      {hasDot && (
                        <motion.span variants={dotV} className={cn("inline-block", dotClassName)}>
                          .
                        </motion.span>
                      )}
                      {!last && "\u00a0"}
                    </motion.span>
                  </span>
                );
              })}
            </span>
          );
        })}
      </motion.span>
    </Tag>
  );
}
