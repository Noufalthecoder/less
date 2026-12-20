"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { Mic } from "lucide-react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { Crop, FOCUS, PulseDot, Rise, SectionHead, WRAP } from "./parts";

const QA = [
  {
    q: "How does this integrate with our existing CRM?",
    a: "Through the documented CRM connector [1], which syncs contacts and ticket history using a field mapping you configure during rollout [2].",
    cites: ["p.12 · Integrations · CRM connector", "p.8 · Rollout · Field mapping"],
  },
  {
    q: "Does the price include staff training?",
    a: "The proposal doesn't say. Training is not mentioned in the commercials or the rollout plan.",
    cites: null,
  },
] as const;

const BULLETS = [
  "Ask about the section currently being viewed.",
  "Get a concise answer with supporting source references.",
  "Use voice where the browser and device support it.",
  "Continue the conversation as the reader explores.",
  "If the source does not contain the answer, LESS. says so rather than inventing one.",
];

export function AskContent() {
  const reduce = useReduceMotion();
  const stage = React.useRef<HTMLDivElement>(null);
  // The two windows grow and settle into place as the section scrolls into view.
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start 92%", "start 40%"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.8, 1]);
  const xL = useTransform(scrollYProgress, [0, 1], [-40, 0]);
  const xR = useTransform(scrollYProgress, [0, 1], [40, 0]);
  const fade = useTransform(scrollYProgress, [0, 1], [0.35, 1]);
  const style = (x: typeof xL) => (reduce ? undefined : { scale, x, opacity: fade });

  const [idx, setIdx] = React.useState<number | null>(null);
  const [shown, setShown] = React.useState(0);
  const answer = idx === null ? undefined : QA[idx];
  const words = React.useMemo(() => answer?.a.split(" ") ?? [], [answer]);

  const ask = (i: number) => {
    setIdx(i);
    setShown(reduce ? Number.MAX_SAFE_INTEGER : 0);
  };
  React.useEffect(() => {
    if (!answer || reduce) return;
    const id = window.setInterval(() => setShown((n) => n + 1), 55);
    return () => window.clearInterval(id);
  }, [answer, reduce]);
  const done = !!answer && shown >= words.length;

  return (
    <section id="ask" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <div className="grid items-end gap-10 lg:grid-cols-12">
          <SectionHead
            className="lg:col-span-7"
            eyebrow="The document can respond"
            title="Don't just read it. Ask it."
            lead={
              <>
                <p>A reader should not have to leave the page to find an answer.</p>
                <p className="mt-4">
                  Select a paragraph, diagram, or page and ask a question. LESS. opens a contextual conversation grounded in that part of the brochure and its source
                  evidence.
                </p>
              </>
            }
          />
          <Rise delay={0.1} className="lg:col-span-4 lg:col-start-9">
            <ul className="text-[0.95rem] text-lp-ink">
              {BULLETS.map((b) => (
                <li key={b} className="flex gap-2.5 border-t border-lp-line py-2.5">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-lp-accent" />
                  {b}
                </li>
              ))}
            </ul>
          </Rise>
        </div>

        <div ref={stage} className="relative mt-14 grid gap-4 md:grid-cols-2">
          <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 z-10 hidden size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lp-accent md:block" />
          <motion.div style={style(xL)}>
            <Crop className="h-full text-lp-ink">
              <div className="h-full border border-lp-line bg-white p-5">
                <p className="font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase">Brochure · Integrations · p.12</p>
                <p
                  className={cn(
                    "mt-3 rounded-lg border p-3 text-sm leading-6 transition-colors",
                    idx === 0 ? "border-lp-accent bg-lp-accent-soft text-lp-ink" : "border-lp-line text-lp-muted",
                  )}
                >
                  A REST API and webhooks are provided. CRM sync uses the documented connector with field mapping configured at rollout.
                </p>
                <div aria-hidden className="mt-4 grid h-24 place-items-center rounded-lg border border-dashed border-lp-line text-xs text-lp-muted">
                  Integration diagram
                </div>
                <p className="mt-3 text-xs text-lp-muted">Select a paragraph, diagram or page, then ask. Try a question →</p>
              </div>
            </Crop>
          </motion.div>

          <motion.div style={style(xR)}>
            <Crop className="h-full text-lp-ink">
              <div className="flex h-full flex-col border border-lp-line bg-white p-5">
                <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase">
                  <PulseDot /> Ask about this
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {QA.map((x, i) => (
                    <button
                      key={x.q}
                      type="button"
                      onClick={() => ask(i)}
                      aria-pressed={idx === i}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-sm text-lp-ink transition-colors",
                        idx === i ? "border-lp-accent bg-lp-accent-soft" : "border-lp-line hover:border-lp-accent",
                        FOCUS,
                      )}
                    >
                      {x.q}
                    </button>
                  ))}
                </div>
                <div aria-live="polite" className="mt-4 min-h-[8rem] flex-1 rounded-lg bg-lp-canvas p-3 text-sm leading-6 text-lp-ink">
                  {!answer ? (
                    <span className="text-lp-muted">
                      Answers appear here, grounded in the selected passage.
                      <span aria-hidden className="lp-caret ml-0.5 inline-block h-4 w-px bg-lp-ink align-middle" />
                    </span>
                  ) : (
                    <>
                      {words.slice(0, shown).map((w, k) =>
                        /^\[\d\]$/.test(w) ? (
                          <span key={k} className="mx-0.5 rounded-sm border border-lp-accent px-1 text-[10px] leading-4 text-lp-accent-ink">
                            {w.slice(1, -1)}
                          </span>
                        ) : (
                          <React.Fragment key={k}>{k > 0 ? " " : ""}{w}</React.Fragment>
                        ),
                      )}
                      {!done && <span aria-hidden className="lp-caret ml-0.5 inline-block h-4 w-px bg-lp-ink align-middle" />}
                      {done && (
                        <span className="mt-3 block">
                          {answer.cites ? (
                            <span className="flex flex-wrap gap-1.5">
                              {answer.cites.map((c, k) => (
                                <span key={c} className="inline-flex gap-1.5 rounded border border-lp-line bg-white px-2 py-1 text-xs text-lp-muted">
                                  <span className="text-lp-accent-ink">{k + 1}</span>
                                  {c}
                                </span>
                              ))}
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-lp-heat/20 px-2.5 py-1 text-xs text-lp-ink">Not stated in the source</span>
                          )}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-lp-muted">
                  <Mic className="size-3.5" aria-hidden /> Voice input where the browser and device support it
                </p>
              </div>
            </Crop>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
