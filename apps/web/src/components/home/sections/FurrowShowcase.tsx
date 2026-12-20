"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { Sparkles, Undo2 } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { EASE, Eyebrow, Glow, Reveal, SplitHeadline } from "../motion";
import { useReduceMotion } from "./parts/hooks";
import { CONTAINER, FOCUS, HEADLINE, MonoTag, Paper } from "./parts/primitives";

type Kind = "confusing" | "term" | "evidence" | "assumption";

const NOTES: { id: Kind; n: string; label: string; text: string; tone: "butter" | "peach" }[] = [
  { id: "confusing", n: "01", label: "Confusing", text: "Four abstract claims in one sentence. Readers outside IT will skip it.", tone: "butter" },
  { id: "term", n: "02", label: "Undefined term", text: "“RAG pipeline” is never explained. Add a one-line definition.", tone: "peach" },
  { id: "evidence", n: "03", label: "Missing evidence", text: "ROI is claimed, but no figure or source backs it.", tone: "peach" },
  { id: "assumption", n: "04", label: "Unclear assumption", text: "“Standard usage” isn’t defined — what changes the price?", tone: "butter" },
];

const TONE = {
  butter: { hex: "#F1F2F7", strong: "#DFE1FB", dot: "bg-lx-accent-bright" },
  peach: { hex: "#E2E4EC", strong: "#FFCFAE", dot: "bg-[#E59A68]" },
};

const ORIGINAL =
  "Leveraging a multi-tenant, event-driven orchestration layer, the platform synergistically operationalises cross-functional document intelligence workflows across heterogeneous enterprise content repositories.";
const REWRITE = "LESS. connects to the places your documents already live, and answers questions about them in seconds.";

function Mark({
  kind,
  children,
  delay,
  active,
  reduce,
  revealed,
}: {
  kind: Kind;
  children: ReactNode;
  delay: number;
  active: boolean;
  reduce: boolean;
  revealed: boolean;
}) {
  const note = NOTES.find((n) => n.id === kind)!;
  const t = TONE[note.tone];
  return (
    <motion.span
      className="rounded-[5px] bg-no-repeat px-0.5 py-0.5 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
      style={{ backgroundImage: `linear-gradient(${active ? t.strong : t.hex}, ${active ? t.strong : t.hex})` }}
      initial={reduce ? false : { backgroundSize: "0% 100%" }}
      animate={revealed ? { backgroundSize: "100% 100%" } : undefined}
      transition={{ duration: 1.1, ease: EASE, delay: reduce ? 0 : delay }}
    >
      {children}
      <sup className="ml-0.5 font-mono text-[9px] font-semibold text-lx-accent-ink">{note.n}</sup>
    </motion.span>
  );
}

export function FurrowShowcase() {
  const paperRef = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();
  const inView = useInView(paperRef, { once: true, margin: "-20% 0px" });
  const revealed = inView || reduce;
  const [applied, setApplied] = useState(false);
  const [focus, setFocus] = useState<Kind | null>(null);

  return (
    <section id="furrow" aria-labelledby="furrow-title" className="relative overflow-hidden pt-20 pb-36 md:pt-28 md:pb-48">
      <Glow className="top-1/4 -left-40 h-[560px] w-[560px]" color="rgba(255,231,214,0.9)" />
      <Glow className="right-0 bottom-0 h-[480px] w-[620px]" color="rgba(255,244,217,0.9)" />
      <div className={CONTAINER}>
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
          {/* copy column */}
          <div className="lg:col-span-5 lg:pt-6">
            <Eyebrow index="04">Furrow AI</Eyebrow>
            <div id="furrow-title">
              <SplitHeadline lines={["Find friction", "before your", "audience does."]} className={HEADLINE} />
            </div>
            <Reveal delay={0.15}>
              <p className="mt-8 max-w-md text-lg leading-relaxed text-lx-muted">
                Furrow AI identifies confusing content, missing evidence, and unanswered questions before publication.
              </p>
            </Reveal>

            <Reveal delay={0.25} className="mt-12">
              <MonoTag>4 findings on page 3</MonoTag>
              <ul className="mt-5 space-y-1">
                {NOTES.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setFocus(n.id)}
                      onMouseLeave={() => setFocus(null)}
                      onFocus={() => setFocus(n.id)}
                      onBlur={() => setFocus(null)}
                      className={cn("group flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/80", FOCUS)}
                    >
                      <span className={cn("size-2 shrink-0 rounded-full", TONE[n.tone].dot)} aria-hidden />
                      <span className="font-mono text-[11px] text-lx-coral">{n.n}</span>
                      <span className="text-[15px] font-medium text-lx-ink">{n.label}</span>
                      <span aria-hidden className="ml-auto h-px w-0 bg-lx-accent/50 transition-all duration-500 group-hover:w-10" />
                    </button>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* document column */}
          <div className="relative lg:col-span-7">
            <div ref={paperRef} className="relative">
              <Paper className="overflow-hidden">
                {/* scanning line */}
                {!reduce && (
                  <motion.div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-10 h-24 bg-gradient-to-b from-transparent via-lx-accent/[0.07] to-transparent"
                    initial={{ top: "-15%", opacity: 0 }}
                    animate={inView ? { top: ["-15%", "105%"], opacity: [0, 1, 1, 0] } : undefined}
                    transition={{ duration: 2.6, ease: "easeInOut" }}
                  >
                    <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-lx-accent/70 to-transparent" />
                  </motion.div>
                )}

                <div className="grid md:grid-cols-[1fr_220px]">
                  <article className="relative isolate px-6 pt-8 pb-12 sm:px-10 sm:pt-12 sm:pb-16" aria-label="Sample proposal page under review">
                    <div className="flex items-center justify-between">
                      <MonoTag className="text-lx-accent-ink">Enterprise SaaS Proposal · p.3</MonoTag>
                      <MonoTag className="hidden sm:inline">Draft</MonoTag>
                    </div>
                    <h3 className="mt-6 text-2xl font-semibold tracking-[-0.03em] text-lx-ink">3. Solution approach</h3>

                    <div className="relative mt-5">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.p
                          key={applied ? "rewrite" : "original"}
                          initial={reduce ? false : { opacity: 0, filter: "blur(4px)" }}
                          animate={{ opacity: 1, filter: "blur(0px)" }}
                          exit={reduce ? undefined : { opacity: 0, filter: "blur(4px)" }}
                          transition={{ duration: 0.4 }}
                          className="text-[15px] leading-[1.75] text-lx-ink/85"
                        >
                          {applied ? (
                            <span className="rounded-md bg-lx-butter px-1 py-0.5">{REWRITE}</span>
                          ) : (
                            <Mark kind="confusing" delay={0.5} active={focus === "confusing"} reduce={reduce} revealed={revealed}>
                              {ORIGINAL}
                            </Mark>
                          )}
                        </motion.p>
                      </AnimatePresence>
                    </div>

                    <p className="mt-5 text-[15px] leading-[1.75] text-lx-ink/85">
                      Answers are generated by our{" "}
                      <Mark kind="term" delay={0.9} active={focus === "term"} reduce={reduce} revealed={revealed}>
                        RAG pipeline
                      </Mark>
                      , which retrieves the relevant passages from your source before it responds.
                    </p>
                    <p className="mt-5 text-[15px] leading-[1.75] text-lx-ink/85">
                      <Mark kind="evidence" delay={1.3} active={focus === "evidence"} reduce={reduce} revealed={revealed}>
                        Customers typically see significant ROI within the first year.
                      </Mark>{" "}
                      Rollout is handled by a dedicated onboarding team.
                    </p>
                    <p className="mt-5 text-[15px] leading-[1.75] text-lx-ink/85">
                      Pricing is ₹4,50,000 per year,{" "}
                      <Mark kind="assumption" delay={1.7} active={focus === "assumption"} reduce={reduce} revealed={revealed}>
                        assuming standard usage
                      </Mark>
                      , billed annually in advance.
                    </p>
                  </article>

                  {/* margin notes */}
                  <ol className="space-y-5 border-t border-dashed border-lx-line bg-lx-canvas/70 px-6 py-8 md:border-t-0 md:border-l md:px-5 md:py-12">
                    {NOTES.map((n, i) => (
                      <motion.li
                        key={n.id}
                        initial={reduce ? false : { opacity: 0, x: 12 }}
                        animate={revealed ? { opacity: 1, x: 0 } : undefined}
                        transition={{ duration: 0.7, ease: EASE, delay: reduce ? 0 : 0.7 + i * 0.4 }}
                        className={cn("rounded-lg p-2 transition-colors", focus === n.id && "bg-white shadow-[0_0_0_1px_rgba(240,230,210,1)]")}
                      >
                        <span className="flex items-center gap-2">
                          <span className={cn("size-1.5 rounded-full", TONE[n.tone].dot)} aria-hidden />
                          <MonoTag className="leading-snug text-lx-ink/70">
                            {n.n} · {n.label}
                          </MonoTag>
                        </span>
                        <p className="mt-1.5 text-[12.5px] leading-snug text-lx-muted">{n.text}</p>
                      </motion.li>
                    ))}
                  </ol>
                </div>
              </Paper>

              {/* floating recommendation */}
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 20, scale: 0.97 }}
                animate={revealed ? { opacity: 1, y: 0, scale: 1 } : undefined}
                transition={{ duration: 0.9, ease: EASE, delay: reduce ? 0 : 2.4 }}
                className="relative z-20 mx-4 -mt-6 sm:mx-0 sm:-mt-8 sm:-ml-8 sm:w-[400px] lg:-ml-16"
              >
                <div className="rounded-[20px] bg-white/90 p-5 shadow-[0_0_0_1px_rgba(240,230,210,1),0_40px_80px_-30px_rgba(120,56,20,0.45)] backdrop-blur-md">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-lx-accent-bright to-lx-blush">
                      <Sparkles className="size-3 text-white" aria-hidden />
                    </span>
                    <MonoTag className="text-lx-accent-ink">Furrow AI · 01</MonoTag>
                  </div>
                  <p className="mt-3 text-[17px] leading-snug font-semibold tracking-[-0.02em] text-lx-ink">Consider simplifying this explanation.</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-lx-muted">
                    <span className="font-mono text-[10px] tracking-[0.12em] uppercase">Suggested · </span>“{REWRITE}”
                  </p>
                  <button
                    type="button"
                    aria-pressed={applied}
                    onClick={() => setApplied((v) => !v)}
                    className={cn(
                      "mt-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors",
                      FOCUS,
                      applied ? "bg-lx-cream text-lx-accent-ink" : "bg-lx-ink text-white hover:bg-lx-accent",
                    )}
                  >
                    {applied ? (
                      <>
                        <Undo2 className="size-3.5" aria-hidden /> Undo rewrite
                      </>
                    ) : (
                      "Apply suggestion"
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
