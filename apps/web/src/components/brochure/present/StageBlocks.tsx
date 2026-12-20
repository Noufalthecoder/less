"use client";

import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { motion, type Variants } from "motion/react";
import * as React from "react";
import { sanitizeHtml } from "@/lib/sanitize";
import type { Block, BlockOf, CalloutTone } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatCountable, parseCountable } from "./slides";

/** Shared easing for the stage: quick start, long settle. */
export const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

/** A block rises out of a soft blur; parents stagger their children. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 26, filter: "blur(8px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.8, ease: STAGE_EASE } },
};
export const stagger = (delay = 0, gap = 0.09): Variants => ({
  hidden: {},
  show: { transition: { delayChildren: delay, staggerChildren: gap } },
});

/** Headline that arrives word by word, each word lifting out of its own mask. */
export function WordReveal({ text, className, delay = 0, reduce }: { text: string; className?: string; delay?: number; reduce: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {words.map((w, i) => (
        <span key={`${i}-${w}`} aria-hidden className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className="inline-block will-change-transform"
            initial={reduce ? false : { y: "105%", rotate: 4, opacity: 0 }}
            animate={{ y: "0%", rotate: 0, opacity: 1 }}
            transition={{ duration: 0.9, ease: STAGE_EASE, delay: delay + i * 0.055 }}
          >
            {w}
            {i < words.length - 1 ? "\u00a0" : ""}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Counts a metric up to its value once; shows the final value at once for reduced motion. Writes the DOM directly: no re-render per frame. */
export function CountUp({ value, reduce, delay = 0 }: { value: string; reduce: boolean; delay?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const parsed = parseCountable(value);
    if (!parsed || reduce) {
      el.textContent = value;
      return;
    }
    el.textContent = formatCountable(parsed, 0);
    let raf = 0;
    const duration = 1400;
    const t0 = performance.now() + delay * 1000;
    const tick = (now: number) => {
      const k = Math.min(Math.max((now - t0) / duration, 0), 1);
      el.textContent = formatCountable(parsed, k >= 1 ? parsed.value : parsed.value * (1 - Math.pow(2, -10 * k)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce, value, delay]);

  return (
    <>
      <span aria-hidden ref={ref} />
      <span className="sr-only">{value}</span>
    </>
  );
}

export function StageMetric({ block, index, reduce }: { block: BlockOf<"metric">; index: number; reduce: boolean }) {
  const c = block.content;
  return (
    <motion.div
      variants={rise}
      className="group relative overflow-hidden rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/12 backdrop-blur-md ring-inset @2xl:p-6"
    >
      <span aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-[#3cc6d9]/20 blur-3xl transition-opacity duration-700 group-hover:opacity-100 @2xl:opacity-60" />
      <p className="text-[11px] font-medium tracking-[0.14em] text-white/55 uppercase">{c.label}</p>
      <p className="mt-3 font-semibold tracking-tight text-white tabular-nums [font-size:clamp(2.2rem,min(4.6cqw,7cqh),4rem)] leading-none">
        <CountUp value={c.value} reduce={reduce} delay={0.5 + index * 0.12} />
        {c.unit && <span className="ml-1 text-[0.45em] font-medium text-white/60">{c.unit}</span>}
      </p>
      {c.note && <p className="mt-3 text-[13px] leading-5 text-white/60">{c.note}</p>}
    </motion.div>
  );
}

const TONE: Record<CalloutTone, { icon: React.ElementType; bar: string; text: string }> = {
  info: { icon: Info, bar: "bg-[#3cc6d9]", text: "text-[#8be3ee]" },
  warning: { icon: AlertTriangle, bar: "bg-amber-300", text: "text-amber-200" },
  success: { icon: CheckCircle2, bar: "bg-emerald-300", text: "text-emerald-200" },
};

function StageCallout({ block, reduce }: { block: BlockOf<"callout">; reduce: boolean }) {
  const t = TONE[block.content.tone];
  const Icon = t.icon;
  return (
    <motion.figure variants={rise} className="relative pl-6">
      <motion.span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-[3px] origin-top rounded-full", t.bar)}
        initial={reduce ? false : { scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 1, ease: STAGE_EASE, delay: 0.6 }}
      />
      <figcaption className={cn("flex items-center gap-2 text-[12px] font-medium tracking-[0.12em] uppercase", t.text)}>
        <Icon className="size-4" aria-hidden /> {block.content.title}
      </figcaption>
      <blockquote className="mt-2 text-[clamp(1.05rem,1.6cqw,1.35rem)] leading-relaxed text-white/85">{block.content.body}</blockquote>
    </motion.figure>
  );
}

function StageList({ block, reduce }: { block: BlockOf<"list">; reduce: boolean }) {
  return (
    <motion.ol variants={stagger(0, 0.08)} className="divide-y divide-white/10 border-y border-white/10">
      {block.content.items.map((item, i) => (
        <motion.li key={`${i}-${item}`} variants={rise} className="relative flex gap-4 py-3.5">
          <span className="w-7 shrink-0 font-mono text-[12px] leading-7 text-[#5fd4e4] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
          <span className="text-[clamp(0.98rem,1.35cqw,1.15rem)] leading-7 text-white/85">{item}</span>
          {!reduce && (
            <motion.span
              aria-hidden
              className="absolute bottom-[-1px] left-0 h-px w-full origin-left bg-gradient-to-r from-[#3cc6d9] via-[#3cc6d9]/40 to-transparent"
              initial={{ scaleX: 0, opacity: 1 }}
              animate={{ scaleX: 1, opacity: 0 }}
              transition={{ duration: 1.6, ease: STAGE_EASE, delay: 0.5 + i * 0.12 }}
            />
          )}
        </motion.li>
      ))}
    </motion.ol>
  );
}

function StageTable({ block }: { block: BlockOf<"table"> }) {
  const { columns, rows, caption } = block.content;
  return (
    <motion.div variants={rise} className="overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10 ring-inset">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-[14px]">
          {caption && <caption className="px-5 pt-4 text-left text-[12px] text-white/50">{caption}</caption>}
          <thead>
            <tr className="border-b border-white/10">
              {columns.map((c) => (
                <th key={c} scope="col" className="px-5 py-3 text-[11px] font-medium tracking-[0.12em] text-white/50 uppercase">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <motion.tbody variants={stagger(0.25, 0.07)}>
            {rows.map((r, i) => (
              <motion.tr key={i} variants={rise} className="border-b border-white/[0.06] last:border-0">
                {r.map((cell, j) => (
                  <td key={j} className={cn("px-5 py-3 align-top leading-6", j === 0 ? "font-medium text-white" : "text-white/75")}>
                    {cell}
                  </td>
                ))}
              </motion.tr>
            ))}
          </motion.tbody>
        </table>
      </div>
    </motion.div>
  );
}

function StageChart({ block, reduce }: { block: BlockOf<"chart">; reduce: boolean }) {
  const { title, data, kind } = block.content;
  const max = Math.max(...data.map((d) => d.value), 1);
  const total = data.reduce((n, d) => n + d.value, 0) || 1;
  return (
    <motion.figure variants={rise} className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10 ring-inset @2xl:p-6">
      <figcaption className="text-[12px] font-medium tracking-[0.12em] text-white/55 uppercase">{title}</figcaption>
      {kind === "pie" ? (
        <div className="mt-5">
          <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
            {data.map((d, i) => (
              <motion.span
                key={d.label}
                className="h-full origin-left"
                style={{ width: `${(d.value / total) * 100}%`, background: `hsl(${188 + i * 22} 70% ${58 - i * 6}%)` }}
                initial={reduce ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.9, ease: STAGE_EASE, delay: 0.5 + i * 0.12 }}
              />
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-[13px] text-white/75">
            {data.map((d, i) => (
              <li key={d.label} className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: `hsl(${188 + i * 22} 70% ${58 - i * 6}%)` }} aria-hidden />
                {d.label} <span className="ml-auto tabular-nums text-white/50">{Math.round((d.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="mt-6 flex h-44 items-end gap-3" aria-label={title}>
          {data.map((d, i) => (
            <li key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
              <span className="text-[12px] text-white/70 tabular-nums">{d.value}</span>
              <motion.span
                aria-hidden
                className="w-full origin-bottom rounded-t-md bg-gradient-to-t from-[#0f9ab3] to-[#5fd4e4]"
                style={{ height: `${Math.max((d.value / max) * 100, 2)}%` }}
                initial={reduce ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 1, ease: STAGE_EASE, delay: 0.5 + i * 0.1 }}
              />
              <span className="w-full truncate text-center text-[11.5px] text-white/55" title={d.label}>
                {d.label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </motion.figure>
  );
}

const prose =
  "text-[clamp(1rem,1.35cqw,1.2rem)] leading-relaxed text-white/75 [&_a]:text-[#8be3ee] [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-3 [&_strong]:font-semibold [&_strong]:text-white";

export function StageText({ block, className }: { block: BlockOf<"text">; className?: string }) {
  return <motion.div variants={rise} className={cn(prose, className)} dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.content.html) }} />;
}

/** Any block, styled for the dark stage. */
export function StageBlock({ block, reduce }: { block: Block; reduce: boolean }) {
  switch (block.type) {
    case "heading":
      return (
        <motion.h3 variants={rise} className="text-[clamp(1.2rem,1.9cqw,1.6rem)] font-semibold tracking-tight text-white">
          {block.content.text}
        </motion.h3>
      );
    case "text":
      return <StageText block={block} />;
    case "list":
      return <StageList block={block} reduce={reduce} />;
    case "table":
      return <StageTable block={block} />;
    case "callout":
      return <StageCallout block={block} reduce={reduce} />;
    case "chart":
      return <StageChart block={block} reduce={reduce} />;
    case "metric":
      return <StageMetric block={block} index={0} reduce={reduce} />;
    case "image":
      return (
        <motion.figure variants={rise} className="overflow-hidden rounded-2xl ring-1 ring-white/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- brochure images are arbitrary remote URLs */}
          <img src={block.content.url} alt={block.content.alt} className="w-full object-cover" />
          {block.content.caption && <figcaption className="px-4 py-2 text-[12px] text-white/55">{block.content.caption}</figcaption>}
        </motion.figure>
      );
  }
}
