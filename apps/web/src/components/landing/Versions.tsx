"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { FOCUS, Rise, SectionHead, WRAP } from "./parts";

const SECTIONS = [
  { h: "Overview", v1: "Resolves routine intents automatically.", v2: "Resolves routine intents automatically.", changed: false },
  { h: "Channels", v1: "Email and chat.", v2: "Email, chat and WhatsApp.", changed: true, who: ["CEO", "Product"] },
  { h: "Languages", v1: "English only.", v2: "English, Hindi, Tamil and Malayalam.", changed: true, who: ["Product"] },
  { h: "Security", v1: "In-region hosting.", v2: "In-region hosting.", changed: false },
  { h: "API", v1: "REST API.", v2: "REST API and webhooks.", changed: true, who: ["Engineering"] },
];

export function Versions() {
  const [v, setV] = React.useState<"v1" | "v2">("v2");
  const [pin, setPin] = React.useState<"latest" | "pinned">("latest");
  const col = (key: "v1" | "v2", cls?: string) => (
    <div className={cn("rounded-xl border border-lp-line bg-white p-4", cls)}>
      <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">{key === "v1" ? "v1 · March" : "v2 · June"}</p>
      <ul className="mt-3 space-y-2">
        {SECTIONS.map((s) => (
          <li
            key={s.h}
            className={cn("rounded-lg border px-3 py-2 text-sm", key === "v2" && s.changed ? "border-lp-accent bg-lp-accent-soft" : "border-lp-line")}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-medium text-lp-ink">{s.h}</span>
              {key === "v2" && s.changed && <span className="rounded-full bg-lp-accent px-2 py-0.5 text-[10px] text-white">Updated</span>}
            </span>
            <span className="text-lp-muted">{s[key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section id="versions" className="scroll-mt-20 border-t border-lp-line bg-lp-surface/50 py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Content that keeps up"
          title="Your product evolves. Your content should too."
          lead={
            <>
              <p>When the product changes, the brochure should not become another outdated document.</p>
              <p className="mt-4">
                Add a changelog, release note or new feature description. LESS. compares it with the previous source, identifies affected claims and stakeholder
                pages, and prepares an updated version.
              </p>
            </>
          }
        />

        <Rise className="mt-10">
          <p className="font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase">The update loop</p>
          <ol className="mt-4 grid gap-px overflow-hidden rounded-xl border border-lp-line bg-lp-line sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Add the new product information.",
              "Identify new, changed and deprecated capabilities.",
              "See which stakeholder pages are affected.",
              "Generate updates only where needed.",
              "Review the changes and source evidence.",
              "Publish the approved version while preserving version history.",
            ].map((x, i) => (
              <li key={x} className="flex gap-3 bg-lp-canvas p-4 text-sm text-lp-ink">
                <span className="font-mono text-xs text-lp-accent-ink">0{i + 1}</span>
                {x}
              </li>
            ))}
          </ol>
        </Rise>

        <Rise className="mt-12">
          <div className="mb-4 flex justify-end md:hidden">
            <div role="group" aria-label="Version" className="flex gap-1 rounded-full bg-lp-surface p-1 text-xs">
              {(["v1", "v2"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={v === x} onClick={() => setV(x)} className={cn("rounded-full px-3 py-1", v === x ? "bg-lp-ink text-lp-canvas" : "text-lp-muted", FOCUS)}>
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {col("v1", v === "v1" ? "" : "hidden md:block")}
            {col("v2", v === "v2" ? "" : "hidden md:block")}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-lp-line bg-white p-4 text-sm">
              <p className="font-medium text-lp-ink">Stakeholder pages updated</p>
              <p className="mt-1 text-lp-muted">CEO · Product · Engineering — only where the change applies. Unchanged sections stay as approved.</p>
            </div>
            <fieldset className="rounded-xl border border-lp-line bg-white p-4 text-sm">
              <legend className="px-1 font-medium text-lp-ink">Authors choose what an existing share link opens</legend>
              {(
                [
                  ["latest", "The latest approved version"],
                  ["pinned", "A pinned version"],
                ] as const
              ).map(([id, label]) => (
                <label key={id} className="mt-2 flex cursor-pointer items-center gap-2 text-lp-muted">
                  <input type="radio" name="pin" checked={pin === id} onChange={() => setPin(id)} className="accent-[#657765]" />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
        </Rise>
      </div>
    </section>
  );
}
