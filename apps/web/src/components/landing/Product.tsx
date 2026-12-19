"use client";

import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";

import { EASE, useReduceMotion } from "@/components/home/motion";

import { Rise, SectionHead, WRAP } from "./parts";

const STEPS = [
  { t: "Understand the source", d: "Extract claims, capabilities, evidence, risks and requirements." },
  { t: "Understand the audience", d: "Identify stakeholder roles, priorities and unanswered questions." },
  { t: "Build the experience", d: "Generate a tailored, navigable brochure from the same source of truth." },
  { t: "Keep it accountable", d: "Link generated claims to source evidence and flag what is missing." },
];

function Panel({ title, children, delay }: { title: string; children: React.ReactNode; delay: number }) {
  const reduce = useReduceMotion();
  return (
    <motion.div
      className="rounded-xl border border-lp-line bg-white p-4"
      initial={reduce ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      <p className="font-mono text-[10px] tracking-[0.18em] text-lp-muted uppercase">{title}</p>
      <div className="mt-3">{children}</div>
    </motion.div>
  );
}

export function Product() {
  return (
    <section id="product" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Meet LESS."
          title="Your content. Reimagined for every audience."
          lead="LESS. reads the source, identifies what matters to each stakeholder, and turns it into a focused, interactive experience."
        />

        <div className="mt-14 grid items-start gap-12 lg:grid-cols-12">
          <ol className="lg:col-span-5">
            {STEPS.map((s, i) => (
              <Rise key={s.t} delay={i * 0.08}>
                <li className="flex gap-5 border-t border-lp-line py-5">
                  <span className="font-mono text-xs text-lp-accent-ink">0{i + 1}</span>
                  <div>
                    <p className="text-lg font-medium tracking-tight text-lp-ink">{s.t}</p>
                    <p className="mt-1 text-sm leading-6 text-lp-muted">{s.d}</p>
                  </div>
                </li>
              </Rise>
            ))}
          </ol>

          <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] lg:col-span-7">
            <Panel title="Source" delay={0}>
              <div className="space-y-2" aria-hidden>
                {[100, 88, 94, 72, 90].map((w, i) => (
                  <div key={i} style={{ width: `${w}%` }} className="h-1.5 rounded-full bg-lp-surface" />
                ))}
              </div>
            </Panel>
            <ArrowRight className="mx-auto hidden size-4 text-lp-muted md:block" aria-hidden />
            <Panel title="Content map" delay={0.25}>
              <ul className="space-y-1.5 text-xs text-lp-ink">
                {["Claims · 42", "Evidence · 31", "Risks · 7", "Open questions · 5"].map((x) => (
                  <li key={x} className="flex items-center gap-2">
                    <span aria-hidden className="size-1.5 rounded-full bg-lp-accent" />
                    {x}
                  </li>
                ))}
              </ul>
            </Panel>
            <ArrowRight className="mx-auto hidden size-4 text-lp-muted md:block" aria-hidden />
            <Panel title="Experiences" delay={0.5}>
              <ul className="space-y-1.5 text-xs text-lp-ink">
                {["CEO", "Product", "Engineering"].map((x) => (
                  <li key={x} className="rounded-md bg-lp-accent-soft px-2 py-1">
                    {x}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      </div>
    </section>
  );
}
