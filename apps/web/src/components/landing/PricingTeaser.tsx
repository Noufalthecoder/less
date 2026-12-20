"use client";

import Link from "next/link";

import { formatUsd, PRICING_TIERS } from "@/lib/pricing";
import { cn } from "@/lib/utils";

import { FOCUS, Rise, SectionHead, WRAP } from "./parts";

export function PricingTeaser() {
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-lp-line bg-lp-canvas py-24 md:py-32">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Simple, usage-aware pricing"
          title="Pay for creating better experiences. Not for every person who reads them."
          lead="Readers should be able to open a shared experience without needing a paid seat. Workspace plans can be based on active brochures, editors, source uploads and AI usage."
        />
        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-lp-line bg-lp-line sm:grid-cols-2 lg:grid-cols-5">
          {PRICING_TIERS.map((t, i) => (
            <Rise key={t.id} delay={i * 0.06} className={cn("bg-lp-canvas p-5", t.highlight && "bg-lp-accent-soft")}>
              <p className="text-sm font-medium text-lp-ink">{t.name}</p>
              <p className="mt-3 text-2xl font-medium tracking-tight text-lp-ink">{t.priceUsd === null ? "Custom" : formatUsd(t.priceUsd)}</p>
              <p className="text-xs text-lp-muted">{t.priceUsd === null ? "negotiated" : "/ month"}</p>
              {t.limits && <p className="mt-4 text-xs text-lp-muted">{t.limits.uploads} uploads · {t.limits.activeBrochures} active brochures</p>}
            </Rise>
          ))}
        </div>
        <p className="mt-4 text-xs text-lp-muted">Illustrative pricing. Readers never need a paid seat.</p>
        <Link href="/pricing" className={cn("mt-6 inline-flex rounded-full border border-lp-line px-5 py-2.5 text-sm text-lp-ink transition-colors hover:bg-lp-surface", FOCUS)}>
          See full pricing
        </Link>
      </div>
    </section>
  );
}
