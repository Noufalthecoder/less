"use client";

import { motion, type Variants } from "motion/react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

export const WRAP = "mx-auto w-full max-w-[1320px] px-6 md:px-10";
export const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-lp-accent focus-visible:ring-offset-2 focus-visible:ring-offset-lp-canvas";

export function Eyebrow({ children, dark, className }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <p className={cn("font-mono text-[11px] tracking-[0.18em] uppercase", dark ? "text-white/60" : "text-lp-muted", className)}>
      <span aria-hidden className="mr-2 inline-block size-1.5 rounded-full bg-lp-accent align-middle" />
      {children}
    </p>
  );
}

/** Card-style entrance when scrolled into view: rises with a slight 3D tilt while a blur clears; static for reduced motion. */
export function Rise({
  children,
  delay = 0,
  y = 18,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const reduce = useReduceMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: y * 1.6, scale: 0.97, rotateX: 8, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, scale: 1, rotateX: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.85, ease: EASE, delay }}
      style={{ transformPerspective: 1000, transformOrigin: "50% 100%" }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Lines of text whose words rise out of a mask, one after another.
 * The scroll trigger lives on the (unclipped) wrapper: a word translated out of its overflow-hidden line is
 * fully clipped, so an IntersectionObserver on the word itself would never fire for wrapped lines.
 */
export function RiseLines({
  lines,
  className,
  lineClassName,
  delay = 0,
  immediate,
}: {
  lines: { text: string; className?: string }[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  /** Animate on mount instead of on scroll (hero). */
  immediate?: boolean;
}) {
  const reduce = useReduceMotion();
  const parent: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.09, delayChildren: reduce ? 0 : delay } },
  };
  const word: Variants = {
    hidden: { y: "108%" },
    show: { y: "0%", transition: reduce ? { duration: 0 } : { duration: 0.9, ease: EASE } },
  };
  return (
    <motion.span
      className={cn("block", className)}
      variants={parent}
      initial="hidden"
      {...(immediate ? { animate: "show" } : { whileInView: "show", viewport: { once: true, margin: "-60px" } })}
    >
      {lines.map((line) => (
        <span key={line.text} className={cn("block overflow-hidden pb-[0.08em]", lineClassName, line.className)}>
          {line.text.split(" ").map((w, k) => (
            <motion.span key={`${w}-${k}`} variants={word} className="mr-[0.22em] inline-block last:mr-0">
              {w}
            </motion.span>
          ))}
        </span>
      ))}
    </motion.span>
  );
}

export function SectionHead({
  eyebrow,
  title,
  lead,
  dark,
  className,
}: {
  eyebrow: string;
  title: string;
  lead?: React.ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("max-w-3xl", className)}>
      <Rise>
        <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      </Rise>
      <h2
        className={cn(
          "mt-5 text-[clamp(1.9rem,4.4vw,3.4rem)] leading-[1.04] font-medium tracking-[-0.04em] text-balance",
          dark ? "text-white" : "text-lp-ink",
        )}
      >
        <RiseLines lines={[{ text: title }]} />
      </h2>
      {lead && (
        <Rise delay={0.15}>
          <div className={cn("mt-6 max-w-2xl text-[1.05rem] leading-7", dark ? "text-white/70" : "text-lp-muted")}>{lead}</div>
        </Rise>
      )}
    </div>
  );
}

/** Keeps the page's smooth-scroll behaviour in one place. */
export function useGoTo() {
  const reduce = useReduceMotion();
  return React.useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (!href.startsWith("#")) return;
      const el = document.getElementById(href.slice(1));
      if (!el) return;
      e.preventDefault();
      const lenis = (window as unknown as { __lenis?: { scrollTo: (t: HTMLElement, o?: object) => void } }).__lenis;
      if (lenis) lenis.scrollTo(el, { offset: -72, duration: 1.2 });
      else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", href);
    },
    [reduce],
  );
}

export const STAKEHOLDERS = [
  { id: "ceo", label: "CEO", need: "Business case" },
  { id: "product", label: "Product", need: "Customer and roadmap fit" },
  { id: "eng", label: "Engineering", need: "Architecture, integrations, risk" },
] as const;

/** Crop-mark corners around a panel. */
export function Crop({ children, className, markClassName }: { children: React.ReactNode; className?: string; markClassName?: string }) {
  const m = cn("pointer-events-none absolute size-2.5 border-current opacity-70", markClassName);
  return (
    <div className={cn("relative", className)}>
      {children}
      <span aria-hidden className={cn(m, "-top-px -left-px border-t border-l")} />
      <span aria-hidden className={cn(m, "-top-px -right-px border-t border-r")} />
      <span aria-hidden className={cn(m, "-bottom-px -left-px border-b border-l")} />
      <span aria-hidden className={cn(m, "-right-px -bottom-px border-r border-b")} />
    </div>
  );
}

/** Accent dot with an expanding ring. */
export function PulseDot({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-block size-2", className)}>
      <span className="lp-pulse absolute inset-0 rounded-full bg-lp-accent" />
      <span className="absolute inset-0 rounded-full bg-lp-accent" />
    </span>
  );
}
