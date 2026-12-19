"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

import { Crop, FOCUS, Rise, SectionHead, WRAP } from "./parts";

interface Level {
  kind: string;
  title: string;
  value: string;
  step: string;
  body: string;
  fields: [string, string][];
  quote?: string;
}

const LEVELS: Level[] = [
  {
    kind: "Claim",
    title: "Customer data is hosted in-region.",
    value: "Brochure",
    step: "Start from the claim.",
    body: "Every statement in the brochure is a source-linked claim, so a reader can ask where it came from.",
    fields: [["Audience", "Engineering"], ["Status", "Approved by author"], ["Linked to", "1 source passage"]],
  },
  {
    kind: "Page",
    title: "Engineering · Security",
    value: "Page 3",
    step: "Know which page it lives on.",
    body: "The claim sits on a stakeholder page generated from the same source as every other audience's page.",
    fields: [["Stakeholder", "Technical lead"], ["Section", "Security"], ["Also used on", "CEO · Risk"]],
  },
  {
    kind: "Passage",
    title: "p.14 · §5.2",
    value: "Page and passage",
    step: "See the exact passage.",
    body: "Page and passage references point to the words the claim was built from, not a general document.",
    fields: [["Page", "14"], ["Section", "5.2 Data handling"], ["Match", "Direct statement"]],
    quote: "Customer data is hosted in the contracted region and is not used to train models shared with other customers.",
  },
  {
    kind: "Source",
    title: "proposal-v2.pdf",
    value: "Source document",
    step: "Open the source document.",
    body: "If the source does not state something, LESS. says “not stated in the source” and flags conflicting evidence for review.",
    fields: [["File", "proposal-v2.pdf"], ["Pages", "40"], ["Conflicts", "None flagged"]],
  },
  {
    kind: "Version",
    title: "v2 · approved",
    value: "Version record",
    step: "Check which version it came from.",
    body: "Source records are version-aware, and a human approves each version before it is published.",
    fields: [["Version", "v2"], ["Approved by", "Author"], ["Previous", "v1 kept in history"]],
  },
];

const POINTS = [
  "Source-linked claims.",
  "Page and passage references.",
  "Clear “not stated in the source” responses.",
  "Conflicting evidence flagged for review.",
  "Human approval before publishing.",
  "Version-aware source records.",
];

export function Evidence() {
  const [i, setI] = React.useState(2);
  const cur = LEVELS[i] ?? LEVELS[0]!;
  const go = (d: number) => setI((n) => (n + d + LEVELS.length) % LEVELS.length);

  return (
    <section id="evidence" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <div className="grid gap-10 lg:grid-cols-12">
          <SectionHead
            className="lg:col-span-7"
            eyebrow="Trust by design"
            title="Every important answer should have an address."
            lead="Make it easy to inspect where a generated statement came from."
          />
          <Rise delay={0.1} className="lg:col-span-4 lg:col-start-9">
            <ul className="space-y-0 text-[0.95rem] text-lp-ink">
              {POINTS.map((p) => (
                <li key={p} className="flex gap-2.5 border-t border-lp-line py-2.5">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-lp-accent" />
                  {p}
                </li>
              ))}
            </ul>
          </Rise>
        </div>

        <div className="mt-14 grid gap-8 lg:grid-cols-12">
          <Rise className="lg:col-span-8">
            <Crop className="text-lp-ink">
              <div className="overflow-hidden border border-lp-line bg-white text-lp-ink">
                <nav aria-label="Address path" className="flex flex-wrap items-center gap-x-2 border-b border-lp-line px-5 py-3 text-xs text-lp-muted">
                  {LEVELS.map((l, k) => (
                    <React.Fragment key={l.kind}>
                      {k > 0 && <span aria-hidden>/</span>}
                      <button
                        type="button"
                        onClick={() => setI(k)}
                        aria-current={k === i ? "step" : undefined}
                        className={cn("rounded px-0.5 transition-colors", k === i ? "text-lp-ink" : "hover:text-lp-ink", FOCUS)}
                      >
                        {l.title}
                      </button>
                    </React.Fragment>
                  ))}
                </nav>

                <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                  <ol className="border-b border-lp-line md:border-r md:border-b-0">
                    {LEVELS.map((l, k) => (
                      <li key={l.kind}>
                        <button
                          type="button"
                          onClick={() => setI(k)}
                          aria-pressed={k === i}
                          className={cn(
                            "flex w-full items-start gap-4 border-b border-l-2 border-b-lp-line px-5 py-4 text-left transition-colors last:border-b-0",
                            k === i ? "border-l-lp-accent bg-lp-accent-soft" : "border-l-transparent hover:bg-lp-canvas",
                            FOCUS,
                          )}
                        >
                          <span className={cn("mt-0.5 font-mono text-xs", k === i ? "text-lp-accent-ink" : "text-lp-muted")}>{k + 1}</span>
                          <span>
                            <span className="block text-[0.95rem] font-medium tracking-tight">{l.title}</span>
                            <span className="block text-xs text-lp-muted">{l.kind}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>

                  <div aria-live="polite" className="p-6 md:p-8">
                    <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">
                      {cur.value} · {cur.kind}
                    </p>
                    <p className="mt-3 text-2xl leading-tight font-medium tracking-[-0.03em]">{cur.title}</p>
                    <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-lp-line pt-4 text-sm">
                      {cur.fields.map(([k, v]) => (
                        <div key={k}>
                          <dt className="font-mono text-[10px] tracking-[0.14em] text-lp-muted uppercase">{k}</dt>
                          <dd className="mt-1 text-lp-ink">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {cur.quote && (
                      <blockquote className="mt-6 border-l-2 border-lp-accent bg-lp-accent-soft/60 px-4 py-3 text-sm leading-6 text-lp-ink">{cur.quote}</blockquote>
                    )}
                  </div>
                </div>
              </div>
            </Crop>
            <p className="mt-3 text-xs text-lp-muted">Sample content for illustration.</p>
          </Rise>

          <Rise delay={0.1} className="lg:col-span-3 lg:col-start-10">
            <p className="font-mono text-xs text-lp-accent-ink">
              {i + 1} / {LEVELS.length}
            </p>
            <h3 className="mt-3 text-2xl leading-tight font-medium tracking-[-0.03em] text-lp-ink">{cur.step}</h3>
            <p className="mt-3 text-[0.95rem] leading-7 text-lp-muted">{cur.body}</p>
            <div className="mt-6 flex gap-2">
              {[
                [-1, "Previous level", ChevronLeft],
                [1, "Next level", ChevronRight],
              ].map(([d, label, Icon]) => {
                const I = Icon as typeof ChevronLeft;
                return (
                  <button
                    key={label as string}
                    type="button"
                    aria-label={label as string}
                    onClick={() => go(d as number)}
                    className={cn("grid size-9 place-items-center rounded-full border border-lp-line text-lp-ink transition-colors hover:bg-lp-surface", FOCUS)}
                  >
                    <I className="size-4" aria-hidden />
                  </button>
                );
              })}
            </div>
          </Rise>
        </div>
      </div>
    </section>
  );
}
