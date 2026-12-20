import { Check } from "lucide-react";
import Link from "next/link";

import { LessLogo } from "@/components/home/brand/LessMark";
import { CONTACT_SALES_HREF, formatInr, PRICING_FOOTNOTE, PRICING_TIERS, type PricingTier } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const ring =
  "outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 focus-visible:ring-offset-lx-canvas";

function Limit({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="text-2xl font-semibold tracking-tight text-lx-ink">{value.toLocaleString("en-IN")}</p>
      <p className="text-xs text-lx-muted">{label}</p>
    </div>
  );
}

function TierCard({ tier }: { tier: PricingTier }) {
  const enterprise = tier.priceInr === null;
  const href = enterprise ? CONTACT_SALES_HREF : "/documents";
  return (
    <article
      id={tier.id}
      aria-labelledby={`${tier.id}-name`}
      className={cn(
        "flex flex-col rounded-2xl border bg-white p-6 shadow-[0_1px_0_rgba(10,37,64,0.03)]",
        tier.highlight ? "border-lx-accent ring-1 ring-lx-accent" : "border-lx-line",
        enterprise && "lg:col-span-full",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${tier.id}-name`} className="text-lg font-semibold text-lx-ink">
          {tier.name}
        </h2>
        {tier.badge && (
          <span
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
              tier.highlight ? "border-lx-accent bg-lx-accent/10 text-lx-accent-ink" : "border-lx-line bg-lx-canvas text-lx-muted",
            )}
          >
            {tier.badge}
          </span>
        )}
      </div>

      <div className={cn(enterprise && "lg:flex lg:items-center lg:justify-between lg:gap-10")}>
        <div className={cn(enterprise && "lg:max-w-3xl")}>
          <p className="mt-4 text-4xl font-semibold tracking-tight text-lx-ink">
            {enterprise ? "Custom" : formatInr(tier.priceInr!)}
            {!enterprise && <span className="ml-1.5 text-sm font-normal text-lx-muted">/ month</span>}
          </p>
          <p className="mt-2 text-sm leading-6 text-lx-muted">{tier.tagline}</p>
        </div>
        <Link
          href={href}
          className={cn(
            "mt-5 inline-flex h-10 w-full items-center justify-center rounded-full px-5 text-sm font-medium transition-colors lg:mt-0 lg:w-auto lg:shrink-0",
            tier.highlight
              ? "bg-lx-accent text-white hover:bg-[#D4401A]"
              : "border border-lx-line bg-white text-lx-ink hover:bg-lx-cream",
            ring,
          )}
        >
          {tier.cta}
        </Link>
      </div>

      {tier.limits && (
        <div className="mt-6 border-t border-lx-line pt-5">
          <p className="mb-3 font-mono text-[11px] tracking-[0.18em] text-lx-muted uppercase">Usage limits</p>
          <div className="grid grid-cols-2 gap-4">
            <Limit value={tier.limits.uploads} label="Uploads / month" />
            <Limit value={tier.limits.activeBrochures} label="Active brochures" />
          </div>
        </div>
      )}

      {tier.features.length > 0 && (
        <ul className="mt-6 space-y-2.5 border-t border-lx-line pt-5 text-sm text-lx-ink">
          {tier.features.map((f) => (
            <li key={f} className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-lx-accent-ink" aria-hidden />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function PricingPage() {
  return (
    <div className="min-h-dvh bg-lx-canvas text-lx-ink antialiased">
      <header className="mx-auto flex max-w-[1240px] items-center justify-between px-6 py-5 md:px-10">
        <Link href="/" aria-label="LESS. — home" className={cn("rounded-full text-[1.15rem]", ring)}>
          <LessLogo />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-2">
          <Link href="/" className={cn("rounded-full px-4 py-2 text-[0.9rem] text-lx-muted hover:text-lx-ink", ring)}>
            Home
          </Link>
          <Link
            href="/documents"
            className={cn("rounded-full bg-lx-accent px-5 py-2.5 text-[0.9rem] font-medium text-white hover:bg-[#D4401A]", ring)}
          >
            Start Creating
          </Link>
        </nav>
      </header>

      <main id="main" className="mx-auto max-w-[1240px] px-6 pb-24 md:px-10">
        <div className="mx-auto max-w-2xl pt-10 pb-12 text-center md:pt-16">
          <p className="font-mono text-[11px] tracking-[0.18em] text-lx-muted uppercase">Pricing</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Simple plans that grow with you.</h1>
          <p className="mt-4 text-base leading-7 text-lx-muted">
            Start free. Upgrade when more stakeholders, editors and documents come on board.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PRICING_TIERS.map((t) => (
            <TierCard key={t.id} tier={t} />
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-lx-muted">{PRICING_FOOTNOTE}</p>
      </main>
    </div>
  );
}
