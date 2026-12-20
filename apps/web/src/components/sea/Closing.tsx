import Link from "next/link";

import { formatUsd, PRICING_TIERS } from "@/lib/pricing";
import { cn } from "@/lib/utils";

import { SEA_FOCUS, SeaLogo } from "./Nav";
import { Pipeline3D } from "@/components/art/Pipeline3D";

import { Reveal } from "./Reveal";
import { Waves } from "./Waves";

const FOOTER_LINKS: [string, string][] = [
  ["Demo", "/demo"],
  ["Pricing", "/pricing"],
  ["Console", "/app"],
];

/** The three plans shown on the landing page, each with three short points. The full list lives on /pricing. */
const SHOWN: Record<string, string[]> = {
  free: ["3 audiences per document", "Brochure editor", "Grounded AI chat"],
  growth: ["Unlimited audiences", "AI editing and rewrites", "Multilingual chat and voice"],
  enterprise: ["Private cloud or on-premises", "SSO and audit logs", "Dedicated support"],
};

export function SeaPricing() {
  const tiers = PRICING_TIERS.filter((t) => t.id in SHOWN);
  return (
    <section id="pricing" className="relative scroll-mt-24 bg-white pt-16 pb-8 md:pt-20">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-sea-teal">Pricing</p>
          <h2 className="mt-3 text-[clamp(32px,4.6vw,54px)] leading-[1.05] font-semibold tracking-[-0.035em] text-sea-ink">Start free. Scale when ready.</h2>
          <p className="mt-4 text-sea-muted">Readers never pay.</p>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {tiers.map((t, i) => (
            <Reveal key={t.id} delay={i * 0.08} className="group">
              <div
                className={cn(
                  "flex h-full flex-col rounded-3xl border p-8 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1",
                  t.highlight ? "border-sea-ink bg-sea-ink text-white" : "border-sea-line bg-white text-sea-ink",
                )}
              >
                <p className="flex items-center justify-between gap-3 text-base font-semibold">
                  {t.name}
                  {t.highlight && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium">Popular</span>}
                </p>
                <p className="mt-4 text-5xl font-semibold tracking-tight">
                  {t.priceUsd === null ? "Custom" : formatUsd(t.priceUsd)}
                  {!!t.priceUsd && <span className={cn("ml-1 text-sm font-normal", t.highlight ? "text-white/60" : "text-sea-muted")}>/mo</span>}
                </p>
                <ul className={cn("mt-8 flex-1 space-y-3 text-sm", t.highlight ? "text-white/80" : "text-sea-muted")}>
                  {SHOWN[t.id]!.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span aria-hidden className={t.highlight ? "text-sea-aqua" : "text-sea-teal"}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href={t.id === "enterprise" ? "/pricing#enterprise" : "/app"}
                  className={cn(
                    "mt-8 rounded-full py-3 text-center text-sm font-medium transition-[transform,background-color] duration-300 hover:-translate-y-px",
                    t.highlight ? "bg-white text-sea-ink hover:bg-sea-mist" : "bg-sea-ink text-white hover:bg-sea-deep",
                    SEA_FOCUS,
                  )}
                >
                  {t.cta}
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-center text-sm">
          <Link href="/pricing" className={`font-medium text-sea-teal underline-offset-4 hover:underline ${SEA_FOCUS}`}>
            Compare all plans →
          </Link>
        </p>
      </div>
    </section>
  );
}

export function SeaCta() {
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-b from-sea-deep to-sea-ink pt-36 pb-32 text-white md:pt-44 md:pb-40">
      <Waves
        className="top-0 h-32"
        flip
        layers={[
          { fill: "#3cc6d9", opacity: 0.45, dur: 24, height: "100%", shape: 2 },
          { fill: "#bfeaf2", opacity: 0.8, dur: 17, height: "80%", reverse: true, shape: 1 },
          { fill: "#ffffff", dur: 21, height: "58%", shape: 0 },
        ]}
      />
      <div aria-hidden className="absolute bottom-0 left-1/2 -z-10 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_106_61/0.3),transparent)]" />
      <Reveal className="relative mx-auto max-w-3xl px-6 text-center">
        <Pipeline3D className="mx-auto mb-10 max-w-[520px]" />
        <h2 className="text-[clamp(40px,6.5vw,80px)] leading-[0.98] font-semibold tracking-[-0.045em]">
          Make every
          <br />
          document <span className="lx-grad-text">count.</span>
        </h2>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link
            href="/app"
            className={`rounded-full bg-white px-7 py-3.5 text-[15px] font-medium text-sea-ink transition-[transform,background-color] duration-300 hover:-translate-y-0.5 hover:bg-sea-mist ${SEA_FOCUS}`}
          >
            Start free →
          </Link>
          <Link
            href="/demo"
            className={`rounded-full border border-white/25 px-7 py-3.5 text-[15px] font-medium text-white transition-[transform,background-color] duration-300 hover:-translate-y-0.5 hover:bg-white/10 ${SEA_FOCUS}`}
          >
            Try the live demo
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

export function SeaFooter() {
  return (
    <footer className="border-t border-white/10 bg-sea-ink py-10 text-white/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 text-sm md:flex-row">
        <div className="flex items-center gap-2 text-white">
          <SeaLogo className="size-6" onDark />
          <span className="font-semibold">
            LESS<span className="text-sea-coral">.</span>
          </span>
          <span className="ml-2 text-white/50">One source. Every audience.</span>
        </div>
        <nav aria-label="Footer" className="flex gap-6">
          {FOOTER_LINKS.map(([l, h]) => (
            <Link key={h} href={h} className={`transition-colors hover:text-white ${SEA_FOCUS}`}>
              {l}
            </Link>
          ))}
        </nav>
        <p>© {new Date().getFullYear()} LESS.</p>
      </div>
    </footer>
  );
}
