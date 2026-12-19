"use client";

import { Mic } from "lucide-react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { FOCUS, SectionHead, WRAP, Rise } from "./parts";

const QA = [
  {
    q: "How does this integrate with our existing CRM?",
    a: "Through the documented CRM connector, which syncs contacts and ticket history using a field mapping you configure during rollout.",
    src: "p.12 · Integrations",
  },
  {
    q: "Does the price include staff training?",
    a: "The proposal doesn't say. Training is not mentioned in the commercials or the rollout plan.",
    src: null,
  },
] as const;

export function AskContent() {
  const reduce = useReduceMotion();
  const [idx, setIdx] = React.useState<number | null>(null);
  const [shown, setShown] = React.useState(0);
  const answer = idx === null ? undefined : QA[idx];
  const words = React.useMemo(() => answer?.a.split(" ") ?? [], [answer]);

  const ask = (i: number) => {
    setIdx(i);
    setShown(reduce ? Number.MAX_SAFE_INTEGER : 0);
  };

  // Stream the answer word by word (skipped for reduced motion).
  React.useEffect(() => {
    if (!answer || reduce) return;
    const id = window.setInterval(() => setShown((n) => n + 1), 55);
    return () => window.clearInterval(id);
  }, [answer, reduce]);

  const done = !!answer && shown >= words.length;
  return (
    <section id="ask" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <SectionHead
            className="lg:col-span-5"
            eyebrow="The document can respond"
            title="Don't just read it. Ask it."
            lead={
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Select a paragraph, diagram or page and ask about it.</li>
                <li>Get a concise answer with source references.</li>
                <li>Use voice where the browser and device support it.</li>
                <li>If the source doesn&apos;t contain the answer, LESS. says so instead of inventing one.</li>
              </ul>
            }
          />

          <Rise className="lg:col-span-7">
            <div className="grid overflow-hidden rounded-2xl border border-lp-line bg-white md:grid-cols-2">
              <div className="border-b border-lp-line p-5 md:border-r md:border-b-0">
                <p className="font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase">Integrations · p.12</p>
                <p
                  className={cn(
                    "mt-3 rounded-lg border p-3 text-sm leading-6 transition-colors",
                    idx === 0 ? "border-lp-accent bg-lp-accent-soft text-lp-ink" : "border-lp-line text-lp-muted",
                  )}
                >
                  A REST API and webhooks are provided. CRM sync uses the documented connector with field mapping configured at rollout.
                </p>
                <p className="mt-3 text-xs text-lp-muted">Select a paragraph, then ask. Try a question →</p>
              </div>

              <div className="flex flex-col p-5">
                <p className="font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase">Ask about this</p>
                <div className="mt-3 flex flex-col gap-2">
                  {QA.map((x, i) => (
                    <button
                      key={x.q}
                      type="button"
                      onClick={() => ask(i)}
                      aria-pressed={idx === i}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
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
                    <span className="text-lp-muted">Answers appear here, grounded in the selected passage.</span>
                  ) : (
                    <>
                      {words.slice(0, shown).join(" ")}
                      {done && (
                        <span className="mt-3 block">
                          {answer.src ? (
                            <span className="inline-flex rounded-full border border-lp-line bg-white px-2.5 py-1 text-xs text-lp-muted">
                              Source · {answer.src}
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
                  <Mic className="size-3.5" aria-hidden /> Voice input on supported browsers
                </p>
              </div>
            </div>
          </Rise>
        </div>
      </div>
    </section>
  );
}
