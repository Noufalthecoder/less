"use client";

import { AnimatePresence, motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { FOCUS, SectionHead, STAKEHOLDERS, WRAP } from "./parts";

type Role = (typeof STAKEHOLDERS)[number]["id"];
interface Card {
  h: string;
  p: string;
  src: string;
  quote: string;
}

const CONTENT: Record<Role, { title: string; cards: Card[] }> = {
  ceo: {
    title: "The business case",
    cards: [
      { h: "Expected business impact", p: "Projected 31% lower cost per resolved ticket in year one.", src: "p.4 · Commercials", quote: "…we project a 31% reduction in cost per resolved ticket within the first twelve months of operation…" },
      { h: "ROI and investment", p: "Payback in month 9 on a platform licence plus a one-time rollout fee.", src: "p.5 · Investment", quote: "Platform licence is billed annually; the rollout fee is one-time. Break-even is reached in month nine…" },
      { h: "Operational risk", p: "A 12-store pilot before any full rollout.", src: "p.8 · Rollout", quote: "A pilot across twelve stores precedes the network-wide rollout, with a go/no-go review at week six…" },
      { h: "Strategic fit", p: "Supports the goal of faster first replies without growing headcount.", src: "p.2 · Context", quote: "Support volume has doubled while headcount is flat; the programme aims to hold response times without new hires…" },
    ],
  },
  product: {
    title: "Customer and roadmap fit",
    cards: [
      { h: "Customer problem", p: "Customers wait 14 hours for a first reply; 38% are repeat contacts.", src: "p.2 · Problem", quote: "Median first-reply time is 14 hours and 38% of contacts are repeats about the same issue…" },
      { h: "Product and roadmap fit", p: "Plugs into the existing helpdesk; no replacement of current tools.", src: "p.6 · Fit", quote: "The service sits alongside the existing helpdesk and does not replace agent tooling on the current roadmap…" },
      { h: "Adoption plan", p: "Starts in suggest-only mode, then auto-resolves simple intents.", src: "p.7 · Adoption", quote: "Phase one runs in suggest-only mode. Auto-resolve is enabled per intent once accuracy passes the agreed threshold…" },
      { h: "Success metrics", p: "First-reply time, resolution rate, repeat-contact rate.", src: "p.9 · Metrics", quote: "Success is measured by first-reply time, resolution rate and repeat-contact rate, reviewed monthly…" },
    ],
  },
  eng: {
    title: "Architecture and risk",
    cards: [
      { h: "Architecture", p: "Event-driven service behind your existing helpdesk; no migration needed.", src: "p.11 · Architecture", quote: "The service subscribes to helpdesk events and writes replies through the existing API; no data migration is required…" },
      { h: "APIs and integrations", p: "REST and webhooks; CRM sync via a documented connector.", src: "p.12 · Integrations", quote: "A REST API and webhooks are provided. CRM sync uses the documented connector with field mapping…" },
      { h: "Security", p: "Data hosted in-region; not used to train shared models.", src: "p.14 · Security", quote: "Customer data is hosted in the contracted region and is not used to train models shared with other customers…" },
      { h: "Implementation effort", p: "Ten weeks from discovery to all stores live.", src: "p.8 · Rollout", quote: "Discovery runs in weeks one and two, a pilot by week six, and the network is live by week ten…" },
    ],
  },
};

export function Demo() {
  const reduce = useReduceMotion();
  const [role, setRole] = React.useState<Role>("ceo");
  const [open, setOpen] = React.useState<string | null>(null);
  const tabs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const data = CONTENT[role];

  const choose = (r: Role) => {
    setRole(r);
    setOpen(null);
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + STAKEHOLDERS.length) % STAKEHOLDERS.length;
    const next = STAKEHOLDERS[n];
    if (next) choose(next.id);
    tabs.current[n]?.focus();
  };

  return (
    <section id="demo" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Same source. Different perspectives."
          title="See the same proposal through three different lenses."
          lead="One sample proposal for an AI customer-support platform. Switch perspective: the page frame stays put, the content changes, and every key claim keeps a “From the source” citation."
        />

        <div className="mt-12 overflow-hidden rounded-2xl border border-lp-line bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lp-line px-4 py-3">
            <div role="tablist" aria-label="Stakeholder perspective" className="flex gap-1 rounded-full bg-lp-surface p-1">
              {STAKEHOLDERS.map((s, i) => (
                <button
                  key={s.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  role="tab"
                  id={`tab-${s.id}`}
                  aria-selected={role === s.id}
                  aria-controls="demo-panel"
                  tabIndex={role === s.id ? 0 : -1}
                  onClick={() => choose(s.id)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm transition-colors",
                    role === s.id ? "bg-lp-ink text-lp-canvas" : "text-lp-muted hover:text-lp-ink",
                    FOCUS,
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => choose("ceo")}
              className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-lp-muted hover:text-lp-ink", FOCUS)}
            >
              <RotateCcw className="size-3.5" aria-hidden /> Reset demo
            </button>
          </div>

          <div id="demo-panel" role="tabpanel" aria-labelledby={`tab-${role}`} className="min-h-[26rem] p-6 md:p-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={role}
                initial={reduce ? false : { opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: -14 }}
                transition={{ duration: 0.28, ease: EASE }}
              >
                <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">
                  {STAKEHOLDERS.find((s) => s.id === role)?.label} view · {data.title}
                </p>
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {data.cards.map((c) => {
                    const isOpen = open === c.h;
                    return (
                      <article key={c.h} className="flex flex-col rounded-xl border border-lp-line bg-lp-canvas p-5">
                        <h3 className="text-lg font-medium tracking-tight text-lp-ink">{c.h}</h3>
                        <p className="mt-2 flex-1 text-[0.95rem] leading-6 text-lp-ink/80">{c.p}</p>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpen(isOpen ? null : c.h)}
                          className={cn(
                            "mt-4 inline-flex items-center gap-1.5 self-start rounded-full border px-2.5 py-1 text-xs transition-colors",
                            isOpen ? "border-lp-accent bg-lp-accent-soft text-lp-accent-ink" : "border-lp-line text-lp-muted hover:text-lp-ink",
                            FOCUS,
                          )}
                        >
                          From the source · {c.src}
                        </button>
                        {isOpen && (
                          <blockquote className="mt-3 border-l-2 border-lp-accent pl-3 text-xs leading-5 text-lp-muted">{c.quote}</blockquote>
                        )}
                      </article>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <p className="mt-3 text-xs text-lp-muted">Sample content for illustration.</p>
      </div>
    </section>
  );
}
