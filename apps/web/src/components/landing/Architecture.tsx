"use client";

import { ChevronRight } from "lucide-react";

import { Rise, SectionHead, WRAP } from "./parts";

const FLOW = ["Source files", "Extraction", "Structured knowledge", "Evidence retrieval", "Stakeholder experience", "Reader interaction", "Furrow insights"];
const DEPLOY = [
  { t: "Cloud workspace", d: "Managed authoring, publishing and AI services." },
  { t: "Private deployment", d: "A controlled environment for organisations with stricter data requirements." },
  { t: "Model flexibility", d: "Hosted models, customer-provided keys, or local inference where supported." },
];

export function Architecture() {
  return (
    <section id="architecture" className="scroll-mt-20 border-t border-lp-line bg-lp-surface/50 py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Under the surface"
          title="Useful AI. Controlled by your content."
          lead="LESS. combines document understanding, retrieval, generation and interaction around a governed source of truth."
        />

        <ol className="mt-12 flex flex-wrap items-center gap-y-3">
          {FLOW.map((f, i) => (
            <Rise key={f} delay={i * 0.07} y={10}>
              <li className="flex items-center">
                <span className="rounded-full border border-lp-line bg-white px-4 py-2 text-sm text-lp-ink">{f}</span>
                {i < FLOW.length - 1 && <ChevronRight className="mx-1 size-4 text-lp-muted" aria-hidden />}
              </li>
            </Rise>
          ))}
        </ol>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {DEPLOY.map((d, i) => (
            <Rise key={d.t} delay={i * 0.1}>
              <div className="h-full rounded-xl border border-lp-line bg-white p-5">
                <p className="text-lg font-medium tracking-tight text-lp-ink">{d.t}</p>
                <p className="mt-2 text-sm leading-6 text-lp-muted">{d.d}</p>
              </div>
            </Rise>
          ))}
        </div>
        <p className="mt-4 text-xs text-lp-muted">Local inference is hardware- and model-dependent.</p>
      </div>
    </section>
  );
}
