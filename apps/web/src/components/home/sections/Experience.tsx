"use client";

import { motion, useInView, useScroll, useTransform } from "motion/react";
import { ArrowRight, MessageCircleQuestion, Send, Sparkles, ThumbsUp, HelpCircle } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { EASE, Eyebrow, Glow, Reveal, SplitHeadline } from "../motion";
import { roleById, TINT } from "../roles";
import { SAMPLE_FACTS } from "./parts/facts";
import { useReduceMotion } from "./parts/hooks";
import { CONTAINER, FOCUS, HEADLINE, MonoTag, SkeletonLines, WindowFrame } from "./parts/primitives";

export const QUESTION = "What does this mean for our business?";

/** Answer as segments; numbers mark citation positions. */
const ANSWER: (string | number)[] = [
  "You replace a manual proposal review with one living document, so each stakeholder gets answers without waiting on your team.",
  1,
  " Cost is fixed at ₹4,50,000 a year plus a one-time ₹1,20,000 setup, and you go live in 10 weeks.",
  2,
];
export const SOURCES = [
  { n: 1, page: "p.4", section: "Executive summary" },
  { n: 2, page: "p.7", section: "Pricing & timeline" },
];

const ANSWER_TEXT = ANSWER.filter((s): s is string => typeof s === "string").join("");
/** Segments with their character offsets in ANSWER_TEXT. */
const SEGMENTS = ANSWER.reduce<{ text: string; cite?: number; start: number; end: number }[]>((acc, seg) => {
  const start = acc.length ? acc[acc.length - 1]!.end : 0;
  acc.push(typeof seg === "number" ? { text: "", cite: seg, start, end: start } : { text: seg, start, end: start + seg.length });
  return acc;
}, []);
const ROLE_CHIPS = ["ceo", "cfo", "cto", "pm", "ops"] as const;

export function Experience() {
  const reduce = useReduceMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [60, -60]);

  return (
    <section
      id="experience"
      aria-labelledby="experience-title"
      className="relative overflow-hidden bg-gradient-to-b from-lx-canvas via-lx-cream/60 to-lx-canvas py-28 md:py-40"
    >
      <Glow className="top-[20%] left-[10%] h-[600px] w-[600px]" color="rgba(255,214,140,0.4)" />
      <Glow className="right-[5%] bottom-[10%] h-[480px] w-[560px]" color="rgba(255,233,168,0.9)" />
      <div className={CONTAINER}>
        <div className="mx-auto max-w-4xl text-center">
          <Eyebrow index="05" className="justify-center">
            Experience
          </Eyebrow>
          <div id="experience-title">
            <SplitHeadline lines={["Give every reader", "a clearer path."]} className={HEADLINE} />
          </div>
          <Reveal delay={0.15}>
            <p className="mx-auto mt-8 max-w-xl text-lg leading-relaxed text-lx-muted">
              Readers pick their role, explore what matters to them, and ask questions answered only from your source.
            </p>
          </Reveal>
        </div>

        <motion.div ref={frameRef} style={{ y }} className="mx-auto mt-16 max-w-[1180px] md:mt-24">
          <WindowFrame url="read.less.app / enterprise-saas-proposal" bodyClassName="flex flex-col">
            <RoleBar />
            <div className="grid md:grid-cols-[360px_1fr]">
              <ChatPanel reduce={reduce} />
              <ReaderContent />
            </div>
          </WindowFrame>
        </motion.div>
      </div>
    </section>
  );
}

function RoleBar() {
  const [active, setActive] = useState<string>("ceo");
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-lx-line/80 px-5 py-3.5 sm:px-6">
      <span className="mr-2 text-[15px] font-semibold tracking-[-0.02em]">
        LESS<span className="text-lx-accent">.</span>
      </span>
      <MonoTag className="hidden sm:inline">Reading as</MonoTag>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reading as (illustration)">
        {ROLE_CHIPS.map((id) => {
          const r = roleById(id);
          const sel = active === id;
          const Icon = r.icon;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={sel}
              onClick={() => setActive(id)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all duration-300",
                FOCUS,
                sel ? cn(TINT[r.tint].bg, "text-lx-ink shadow-[0_0_0_1px_rgba(235,80,39,0.2)]") : "text-lx-muted hover:bg-lx-canvas hover:text-lx-ink",
              )}
            >
              <Icon className="size-3.5" strokeWidth={1.7} aria-hidden />
              {r.short === "PM" ? "Product" : r.short === "Ops" ? "Operations" : r.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ChatPanel({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-25% 0px" });
  const [chars, setChars] = useState(0);
  const [feedback, setFeedback] = useState<"helpful" | "unclear" | null>(null);
  const total = ANSWER_TEXT.length;
  const done = reduce || chars >= total;

  useEffect(() => {
    if (reduce || !inView) return;
    const id = setInterval(() => {
      setChars((c) => {
        if (c >= total) {
          clearInterval(id);
          return c;
        }
        return Math.min(total, c + 3);
      });
    }, 28);
    return () => clearInterval(id);
  }, [inView, reduce, total]);

  // render segments up to `shown` characters; a citation appears once the text before it is complete
  const shown = reduce ? total : chars;
  const nodes = SEGMENTS.map((seg, i) => {
    if (seg.cite !== undefined) return shown >= seg.end ? <Citation key={i} n={seg.cite} reduce={reduce} /> : null;
    return <Fragment key={i}>{seg.text.slice(0, Math.max(0, shown - seg.start))}</Fragment>;
  });

  return (
    <aside
      ref={ref}
      aria-label="Source-grounded assistant"
      className="order-2 flex flex-col border-t border-lx-line/80 bg-lx-canvas/70 md:order-1 md:border-t-0 md:border-r"
    >
      <div className="flex items-center gap-2 px-5 pt-5">
        <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-lx-accent to-lx-coral">
          <Sparkles className="size-3.5 text-white" aria-hidden />
        </span>
        <span className="text-[13px] font-semibold">Ask this document</span>
        <MonoTag className="ml-auto text-[#B23A12]">Source only</MonoTag>
      </div>

      <div className="flex-1 space-y-4 px-5 py-5">
        {/* user question */}
        <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-lx-ink px-4 py-2.5 text-[13.5px] text-white">{QUESTION}</div>

        {/* answer */}
        <div className="rounded-2xl rounded-bl-md bg-white p-4 shadow-[0_0_0_1px_rgba(240,230,210,1)]">
          <p className="sr-only">
            {ANSWER_TEXT} Sources: {SOURCES.map((s) => `[${s.n}] ${s.page}, ${s.section}`).join("; ")}.
          </p>
          <p aria-hidden className="min-h-[7.5rem] text-[13.5px] leading-relaxed text-lx-ink">
            {nodes}
            {!done && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-lx-accent" />}
          </p>
          <motion.div
            aria-hidden
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={done ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.6, ease: EASE, delay: 0.2 }}
            className="mt-4 space-y-1.5 border-t border-dashed border-lx-line pt-3"
          >
            <MonoTag>Sources</MonoTag>
            {SOURCES.map((s) => (
              <div key={s.n} className="flex items-center gap-2 text-[12px] text-lx-muted">
                <span className="grid size-4 place-items-center rounded bg-lx-cream font-mono text-[9.5px] font-semibold text-lx-accent-ink">{s.n}</span>
                <span className="font-mono text-[11px] text-lx-ink">{s.page}</span>
                {s.section}
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={done ? { opacity: 1 } : undefined}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-wrap gap-2"
        >
          {(
            [
              ["helpful", "Helpful", ThumbsUp],
              ["unclear", "Still unclear", HelpCircle],
            ] as const
          ).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={feedback === k}
              onClick={() => setFeedback(feedback === k ? null : k)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors",
                FOCUS,
                feedback === k ? "bg-lx-accent text-white" : "bg-white text-lx-muted shadow-[0_0_0_1px_rgba(240,230,210,1)] hover:text-lx-ink",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
            </button>
          ))}
        </motion.div>

        <motion.a
          href="#collective"
          initial={reduce ? false : { opacity: 0, x: -8 }}
          animate={done ? { opacity: 1, x: 0 } : undefined}
          transition={{ duration: 0.6, ease: EASE, delay: 0.8 }}
          className={cn("group flex items-center justify-between rounded-xl bg-lx-butter/70 px-3.5 py-2.5 text-[12.5px]", FOCUS)}
        >
          <span>
            <MonoTag className="mr-2 text-[#B23A12]">Relevant next</MonoTag>
            <span className="font-medium text-lx-ink">Implementation plan</span>
          </span>
          <ArrowRight className="size-3.5 text-lx-ink transition-transform group-hover:translate-x-1" aria-hidden />
        </motion.a>
      </div>

      <div className="m-4 mt-0 flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-[12.5px] text-lx-muted shadow-[0_0_0_1px_rgba(240,230,210,1)]">
        Ask a follow-up…
        <Send className="ml-auto size-3.5 text-lx-accent" aria-hidden />
      </div>
    </aside>
  );
}

function Citation({ n, reduce }: { n: number; reduce: boolean }) {
  return (
    <motion.sup
      initial={reduce ? false : { opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="mx-0.5 inline-grid size-4 place-items-center rounded bg-lx-cream align-super font-mono text-[9.5px] font-semibold text-lx-accent-ink"
      data-testid="citation"
    >
      {n}
    </motion.sup>
  );
}

function ReaderContent() {
  return (
    <div className="order-1 bg-white px-6 py-8 sm:px-10 sm:py-10 md:order-2">
      <MonoTag className="text-lx-accent-ink">For the CEO · 3 min read</MonoTag>
      <h3 className="mt-4 max-w-lg text-3xl leading-[1.05] font-semibold tracking-[-0.035em] text-lx-ink sm:text-[2.4rem]">
        Clearer proposals, faster decisions.
      </h3>
      <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-lx-muted">
        A summary of what changes for your business, what it costs, and when it pays back — drawn from the full proposal.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          ["Annual", SAMPLE_FACTS.licence.value.replace(" licence", "")],
          ["One-time", "₹1,20,000"],
          ["Go-live", "10 weeks"],
        ].map(([k, v]) => (
          <div key={k} className="border-l-2 border-lx-coral/70 pl-3">
            <MonoTag>{k}</MonoTag>
            <p className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-lx-ink">{v}</p>
          </div>
        ))}
      </div>

      {/* highlighted, askable block */}
      <div className="relative mt-8 rounded-2xl bg-lx-cream/70 p-5 ring-1 ring-lx-accent/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-sm">
            <MonoTag>Business impact</MonoTag>
            <p className="mt-2 text-[15px] leading-relaxed text-lx-ink">
              Proposal reviews that took days of back-and-forth now resolve in one shared, cited document.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-lx-accent-ink shadow-[0_8px_24px_-10px_rgba(235,80,39,0.5)]">
            <MessageCircleQuestion className="size-3.5" aria-hidden />
            Ask about this
          </span>
        </div>
      </div>

      <div className="mt-8 space-y-6">
        {["Why now", "Implementation plan"].map((t, i) => (
          <div key={t}>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] text-lx-coral">0{i + 2}</span>
              <span className="text-[15px] font-semibold tracking-[-0.01em] text-lx-ink">{t}</span>
            </div>
            <SkeletonLines widths={[96, 88, 54]} className="mt-3" />
          </div>
        ))}
      </div>
    </div>
  );
}
