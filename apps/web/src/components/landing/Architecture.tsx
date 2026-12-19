"use client";

import { motion, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";

import { Crop, Rise, SectionHead, WRAP } from "./parts";

const FLOW = ["Source files", "Extraction", "Structured knowledge", "Evidence retrieval", "Stakeholder experience", "Reader interaction", "Furrow insights"];
const DEPLOY = [
  { k: "Cloud workspace", d: "Managed authoring, publishing, and AI services." },
  { k: "Private deployment", d: "Controlled environment for organisations with stricter data requirements." },
  { k: "Model flexibility", d: "Hosted models, customer-provided keys, or local inference where supported." },
];

export function Architecture() {
  const reduce = useReduceMotion();
  const rail = React.useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: rail, offset: ["start 75%", "end 55%"] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="architecture" className="scroll-mt-20 bg-lp-dark py-24 text-white md:py-32">
      <div className={WRAP}>
        <SectionHead
          dark
          eyebrow="Under the surface"
          title="Useful AI. Controlled by your content."
          lead="LESS. combines document understanding, retrieval, generation, and interaction around a governed source of truth."
        />

        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-[11px] tracking-[0.18em] text-white/50 uppercase">Conceptual flow</p>
            <ol ref={rail} className="relative mt-6 ml-2 space-y-6 pl-8">
              <span aria-hidden className="absolute top-1 bottom-1 left-0 w-px bg-lp-dark-line" />
              <motion.span
                aria-hidden
                className="absolute top-1 bottom-1 left-0 w-px origin-top bg-lp-accent"
                style={reduce ? undefined : { scaleY: fill }}
              />
              {FLOW.map((f, i) => (
                <Rise key={f} delay={i * 0.04} y={8}>
                  <li className="relative text-[1.05rem] text-white/90">
                    <span aria-hidden className="absolute top-2 -left-[2.2rem] size-2 -translate-x-px rounded-full bg-lp-accent ring-4 ring-lp-dark" />
                    <span className="mr-3 font-mono text-xs text-white/40">0{i + 1}</span>
                    {f}
                  </li>
                </Rise>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] tracking-[0.18em] text-white/50 uppercase">Deployment direction</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {DEPLOY.map((d, i) => (
                <Rise key={d.k} delay={i * 0.1}>
                  <Crop className="h-full text-white">
                    <div className="flex h-full min-h-[11rem] flex-col justify-between border border-lp-dark-line p-5">
                      <p className="text-xl leading-tight font-medium tracking-tight text-white">{d.k}</p>
                      <p className="mt-6 text-sm leading-6 text-white/60">{d.d}</p>
                    </div>
                  </Crop>
                </Rise>
              ))}
            </div>
            <p className="mt-5 text-xs text-white/45">Local inference is hardware- and model-dependent.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
