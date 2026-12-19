"use client";

import { AnimatePresence, motion } from "motion/react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { SectionHead, WRAP } from "./parts";

const STEPS = [
  { n: "01", t: "Upload", d: "Bring a proposal, product brief, presentation or knowledge document.", pv: ["proposal.pdf", "product-brief.docx", "deck.pptx"] },
  { n: "02", t: "Understand", d: "LESS. extracts important information and maps it to stakeholder needs.", pv: ["CEO → ROI, investment", "Product → fit, adoption", "Engineering → APIs, security"] },
  { n: "03", t: "Generate", d: "Create a tailored interactive experience for each audience.", pv: ["CEO brochure · 6 pages", "Product brochure · 7 pages", "Engineering brochure · 8 pages"] },
  { n: "04", t: "Refine", d: "Edit pages manually or use prompts to rewrite, reorganise, and improve individual sections.", pv: ["“Make this section shorter”", "“Lead with the risk”", "Locked: pricing table"] },
  { n: "05", t: "Validate", d: "Furrow checks for ambiguity, missing evidence, conflicting claims and content friction.", pv: ["Ambiguous term · p.3", "Evidence missing · p.5", "Conflict · p.2 vs p.7"] },
  { n: "06", t: "Publish", d: "Share a live experience. Each reader follows a relevant path.", pv: ["One share link", "Role entry links", "Version pinned or latest"] },
] as const;

export function HowItWorks() {
  const reduce = useReduceMotion();
  const [active, setActive] = React.useState(0);
  const refs = React.useRef<(HTMLLIElement | null)[]>([]);

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const step = STEPS[active] ?? STEPS[0];
  return (
    <section id="how" className="scroll-mt-20 border-t border-lp-line bg-lp-surface/50 py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead eyebrow="From document to decision" title="One source. A better journey." />

        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          <ol className="lg:col-span-6">
            {STEPS.map((s, i) => (
              <li
                key={s.n}
                data-i={i}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                className={cn(
                  "relative border-t border-lp-line py-9 pl-8 transition-opacity duration-500 md:py-12",
                  i === active ? "opacity-100" : "opacity-45",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-[2.9rem] left-0 size-2 rounded-full transition-colors md:top-[3.7rem]",
                    i === active ? "bg-lp-accent" : "bg-lp-line",
                  )}
                />
                <p className="font-mono text-xs tracking-[0.18em] text-lp-muted">{s.n}</p>
                <h3 className="mt-2 text-2xl font-medium tracking-tight text-lp-ink">{s.t}</h3>
                <p className="mt-2 max-w-md text-[0.98rem] leading-7 text-lp-muted">{s.d}</p>
                {/* Mobile: the preview sits with its step. */}
                <ul className="mt-4 space-y-1.5 lg:hidden">
                  {s.pv.map((x) => (
                    <li key={x} className="rounded-md border border-lp-line bg-white px-3 py-2 text-xs text-lp-ink">
                      {x}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>

          <div className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-28 rounded-2xl border border-lp-line bg-white p-6">
              <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">
                {step.n} / {step.t}
              </p>
              <AnimatePresence mode="wait">
                <motion.ul
                  key={step.n}
                  className="mt-5 space-y-2.5"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  {step.pv.map((x) => (
                    <li key={x} className="rounded-lg border border-lp-line bg-lp-canvas px-4 py-3 text-sm text-lp-ink">
                      {x}
                    </li>
                  ))}
                </motion.ul>
              </AnimatePresence>
              <p className="mt-5 text-xs text-lp-muted">Illustrative preview.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
