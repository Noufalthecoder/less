"use client";

import { ArrowRight } from "lucide-react";
import * as React from "react";

import { ZH_COMPANY, ZH_ROLES, type ZhRole } from "@/lib/sim/zenohosp/constants";
import { cn } from "@/lib/utils";

import { ZhReader } from "./ZhReader";

/** Shown on the common link; "Other" maps to the general brochure. */
const OPTIONS: { role: ZhRole; label: string; hint: string }[] = ZH_ROLES.map((r) =>
  r.id === "general"
    ? { role: r, label: "Other", hint: "Not one of the above? Read the general brochure." }
    : { role: r, label: r.label, hint: r.lens },
);

/** /b/zenohosp: one link for everyone. The reader picks who they are and gets that brochure; "Other" gets the general one. */
export function ZhCommonReader() {
  const [picked, setPicked] = React.useState<ZhRole | null>(null);
  if (picked) return <ZhReader role={picked} />;

  return (
    <main className="grid min-h-dvh place-items-center bg-lx-canvas px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-lx-line bg-white p-6 sm:p-7">
        <p className="text-[12px] font-medium tracking-[0.08em] text-lx-accent-ink uppercase">{ZH_COMPANY}</p>
        <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-lx-ink">Who are you reading as?</h1>
        <p className="mt-1 text-[13.5px] text-lx-muted">We’ll open the brochure written for you.</p>
        <ul className="mt-5 space-y-2" aria-label="Choose your role">
          {OPTIONS.map((o) => (
            <li key={o.role.id}>
              <button
                type="button"
                onClick={() => setPicked(o.role)}
                data-testid={`zh-pick-${o.role.id}`}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-xl border border-lx-line px-4 py-3 text-left transition-colors hover:border-lx-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent",
                  o.role.id === "general" && "border-dashed",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold text-lx-ink">{o.label}</span>
                  <span className="block text-[12.5px] leading-snug text-lx-muted">{o.hint}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-lx-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
