"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, FileText } from "lucide-react";
import { type KeyboardEvent, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { EASE, Eyebrow, Glow, Reveal, SplitHeadline } from "../motion";
import { roleById, TINT } from "../roles";
import { SAMPLE_FACTS, SOURCE_DOC, type SourceFact } from "./parts/facts";
import { useReduceMotion } from "./parts/hooks";
import { CONTAINER, FOCUS, HEADLINE, MonoTag, Paper, SkeletonLines } from "./parts/primitives";

interface PerspectiveView {
  id: string;
  roleId: string;
  label: string;
  kicker: string;
  title: string;
  lead: string;
  points: string[];
  /** facts in this view's order, with this audience's wording */
  facts: { id: SourceFact["id"]; label: string }[];
  visual: "outcome" | "architecture" | "cost" | "roadmap" | "api";
}

export const PERSPECTIVES: PerspectiveView[] = [
  {
    id: "ceo",
    roleId: "ceo",
    label: "CEO",
    kicker: "Business outcomes & ROI",
    title: "Clearer proposals, faster decisions.",
    lead: "Every buyer reads the part that matters to them — so deals stall less on questions nobody answered.",
    points: ["One source of truth across every deal", "Value case stated in the buyer's own terms", "Live in a single quarter"],
    facts: [
      { id: "golive", label: "Time to value" },
      { id: "licence", label: "Annual investment" },
      { id: "implementation", label: "Upfront" },
      { id: "hosting", label: "Risk posture" },
    ],
    visual: "outcome",
  },
  {
    id: "cto",
    roleId: "cto",
    label: "CTO",
    kicker: "Architecture & security",
    title: "Fits the stack you already run.",
    lead: "Single sign-on, your CRM and document stores, region-pinned data, and an audit trail behind every answer.",
    points: ["SSO via SAML / OIDC", "Connectors for CRM and drive storage", "Every answer logged with its source"],
    facts: [
      { id: "hosting", label: "Hosting" },
      { id: "golive", label: "Rollout" },
      { id: "implementation", label: "Integration services" },
      { id: "licence", label: "Platform licence" },
    ],
    visual: "architecture",
  },
  {
    id: "cfo",
    roleId: "cfo",
    label: "CFO",
    kicker: "Pricing & financial impact",
    title: "Predictable cost. Visible return.",
    lead: "A flat annual licence, a single implementation fee, and nothing metered by surprise.",
    points: ["No usage-based overage", "Implementation billed once", "Annual terms, renewable"],
    facts: [
      { id: "licence", label: "Recurring" },
      { id: "implementation", label: "One-time" },
      { id: "golive", label: "Billing starts after" },
      { id: "hosting", label: "Compliance" },
    ],
    visual: "cost",
  },
  {
    id: "product",
    roleId: "pm",
    label: "Product",
    kicker: "Features, roadmap & adoption",
    title: "Features your teams will actually use.",
    lead: "Role-aware brochures, grounded chat and engagement signals — rolled out in three clear milestones.",
    points: ["Week 2 — first brochure published", "Week 6 — role views for all deals", "Week 10 — full team adoption"],
    facts: [
      { id: "golive", label: "Roadmap" },
      { id: "hosting", label: "Trust" },
      { id: "licence", label: "Licence" },
      { id: "implementation", label: "Onboarding" },
    ],
    visual: "roadmap",
  },
  {
    id: "engineering",
    roleId: "dev",
    label: "Engineering",
    kicker: "APIs & implementation",
    title: "API-first, from day one.",
    lead: "REST endpoints and webhooks for documents, versions and answers — with sandbox keys during implementation.",
    points: ["REST + webhooks", "Typed SDK for TypeScript", "Sandbox environment included"],
    facts: [
      { id: "implementation", label: "Implementation" },
      { id: "golive", label: "Production cutover" },
      { id: "hosting", label: "Infrastructure" },
      { id: "licence", label: "Licence" },
    ],
    visual: "api",
  },
];

export function Personalize() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const reduce = useReduceMotion();
  const view = PERSPECTIVES[active]!;
  const role = roleById(view.roleId);
  const tint = TINT[role.tint];

  const select = (i: number) => {
    const n = (i + PERSPECTIVES.length) % PERSPECTIVES.length;
    setActive(n);
    tabRefs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const map: Record<string, number> = { ArrowRight: active + 1, ArrowDown: active + 1, ArrowLeft: active - 1, ArrowUp: active - 1, Home: 0, End: PERSPECTIVES.length - 1 };
    const next = map[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(next);
  };

  return (
    <section
      id="personalize"
      aria-labelledby="personalize-title"
      className="relative overflow-hidden bg-gradient-to-b from-lx-canvas via-white to-lx-lavender/50 py-28 md:py-40"
    >
      <Glow className="top-1/3 right-[-12%] h-[620px] w-[620px]" color="rgba(245,182,230,0.35)" />
      <div className={CONTAINER}>
        <div className="max-w-4xl">
          <Eyebrow index="02">Personalize</Eyebrow>
          <div id="personalize-title">
            <SplitHeadline lines={["One document.", "Different perspectives."]} className={HEADLINE} />
          </div>
          <Reveal delay={0.15}>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-lx-muted">
              Choose a reader. The emphasis, order and language adapt — the facts never move.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 grid gap-10 lg:mt-24 lg:grid-cols-12 lg:gap-8">
          {/* source column */}
          <div className="relative min-w-0 lg:col-span-4">
            <Reveal className="lg:sticky lg:top-28">
              <MonoTag>Source · read-only</MonoTag>
              <Paper className="mt-4 max-w-sm p-6 lg:-rotate-2">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-lx-violet" strokeWidth={1.6} aria-hidden />
                  <span className="text-sm font-semibold tracking-[-0.01em]">{SOURCE_DOC}</span>
                </div>
                <SkeletonLines widths={[100, 92, 70]} className="mt-5" />
                <ul className="mt-5 space-y-2.5" aria-label="Source facts">
                  {Object.values(SAMPLE_FACTS).map((f) => (
                    <li key={f.id} className="flex items-baseline justify-between gap-3 border-b border-dashed border-lx-line pb-2 text-[13px]">
                      <span className="text-lx-ink">{f.value}</span>
                      <span className="shrink-0 font-mono text-[10px] text-lx-muted">{f.source.split(" · ")[0]}</span>
                    </li>
                  ))}
                </ul>
                <SkeletonLines widths={[96, 60]} className="mt-5" />
              </Paper>
              <p className="mt-4 max-w-xs font-mono text-[10px] leading-relaxed tracking-[0.06em] text-lx-muted">
                SAMPLE PROPOSAL DATA · Every view below is generated from these four facts.
              </p>
              {/* connector toward the preview */}
              <svg aria-hidden className="absolute top-40 -right-10 hidden h-40 w-28 lg:block" viewBox="0 0 112 160" fill="none">
                <motion.path
                  d="M2 20 C 60 20, 50 140, 110 140"
                  stroke="#8B5CF6"
                  strokeOpacity={0.5}
                  strokeWidth={1.2}
                  initial={reduce ? false : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.2, ease: EASE, delay: 0.4 }}
                />
                <circle cx="110" cy="140" r="3" fill="#7C3AED" />
              </svg>
            </Reveal>
          </div>

          {/* perspective column */}
          <div className="min-w-0 lg:col-span-8">
            <div
              role="tablist"
              aria-label="Choose a stakeholder perspective"
              className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible"
            >
              {PERSPECTIVES.map((p, i) => {
                const r = roleById(p.roleId);
                const Icon = r.icon;
                const selected = i === active;
                return (
                  <button
                    key={p.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    role="tab"
                    id={`${baseId}-tab-${p.id}`}
                    aria-selected={selected}
                    aria-controls={`${baseId}-panel`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(i)}
                    onKeyDown={onKey}
                    className={cn(
                      "relative flex shrink-0 snap-start items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-colors duration-300",
                      FOCUS,
                      selected ? "text-lx-ink" : "text-lx-muted hover:text-lx-ink",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId={reduce ? undefined : `${baseId}-pill`}
                        className={cn("absolute inset-0 rounded-full shadow-[0_0_0_1px_rgba(124,58,237,0.18)]", TINT[r.tint].bg)}
                        transition={{ duration: 0.5, ease: EASE }}
                      />
                    )}
                    <Icon className="relative size-4" strokeWidth={1.7} aria-hidden />
                    <span className="relative">{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id={`${baseId}-panel`}
              aria-labelledby={`${baseId}-tab-${view.id}`}
              tabIndex={0}
              className={cn("relative mt-6 rounded-[28px]", FOCUS)}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.article
                  key={view.id}
                  data-testid={`perspective-${view.id}`}
                  initial={reduce ? false : { opacity: 0, y: 16, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={reduce ? undefined : { opacity: 0, y: -10, filter: "blur(6px)" }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="overflow-hidden rounded-[28px] bg-white shadow-[0_0_0_1px_rgba(233,227,243,1),0_50px_100px_-50px_rgba(76,45,150,0.35)]"
                >
                  {/* tinted brochure header */}
                  <div className={cn("relative overflow-hidden px-7 pt-7 pb-9 md:px-10 md:pt-10", tint.bg)}>
                    <div
                      aria-hidden
                      className="absolute -top-24 -right-16 size-72 rounded-full opacity-70 blur-2xl"
                      style={{ background: `radial-gradient(closest-side, ${tint.hex}, transparent)` }}
                    />
                    <div className="relative flex items-center justify-between gap-4">
                      <MonoTag className={tint.ink}>For the {view.label} · {view.kicker}</MonoTag>
                      <MonoTag className="hidden sm:inline">{SOURCE_DOC}</MonoTag>
                    </div>
                    <div className="relative mt-8 grid items-end gap-8 md:grid-cols-[1.25fr_1fr]">
                      <div>
                        <h3 className="text-3xl leading-[1.02] font-semibold tracking-[-0.035em] text-lx-ink md:text-[2.6rem]">{view.title}</h3>
                        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-lx-ink/70">{view.lead}</p>
                      </div>
                      <PerspectiveVisual kind={view.visual} hex={tint.hex} />
                    </div>
                  </div>

                  <div className="grid gap-8 px-7 py-8 md:grid-cols-[0.85fr_1.3fr] md:px-10 md:py-10">
                    <ul className="space-y-3">
                      {view.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-3 text-[15px] text-lx-ink">
                          <span className={cn("mt-1 grid size-4 shrink-0 place-items-center rounded-full", tint.bg)}>
                            <Check className={cn("size-2.5", tint.ink)} strokeWidth={3} aria-hidden />
                          </span>
                          {pt}
                        </li>
                      ))}
                    </ul>
                    <dl className="divide-y divide-lx-line/80">
                      {view.facts.map((f, i) => {
                        const fact = SAMPLE_FACTS[f.id];
                        return (
                          <div key={f.id} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3", i === 0 && "pt-0")}>
                            <dt className="w-full font-mono text-[10px] tracking-[0.14em] text-lx-muted uppercase sm:w-auto">{f.label}</dt>
                            <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className={cn("text-[15px] font-medium text-lx-ink", i === 0 && "font-semibold")}>{fact.value}</span>
                              <span
                                className="inline-flex shrink-0 items-center gap-1 rounded-full whitespace-nowrap bg-lx-lavender px-2 py-0.5 font-mono text-[9.5px] text-lx-violet"
                                title={`Same source · ${fact.source}`}
                              >
                                <ArrowUpRight className="size-2.5" aria-hidden />
                                same source · {fact.source.split(" · ")[0]}
                              </span>
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Small original illustration per perspective. */
function PerspectiveVisual({ kind, hex }: { kind: PerspectiveView["visual"]; hex: string }) {
  const common = "h-28 w-full max-w-[280px] md:ml-auto";
  if (kind === "outcome")
    return (
      <svg aria-hidden viewBox="0 0 280 112" className={common} fill="none">
        <path d="M4 100 C 70 96, 110 80, 150 58 S 230 14, 276 8" stroke="#7C3AED" strokeWidth="2" />
        <path d="M4 100 C 70 96, 110 80, 150 58 S 230 14, 276 8 L276 112 L4 112Z" fill={hex} fillOpacity=".35" />
        <circle cx="150" cy="58" r="5" fill="#fff" stroke="#7C3AED" strokeWidth="2" />
        <text x="160" y="80" className="fill-lx-ink/60 font-mono text-[9px]">GO-LIVE · WK 10</text>
      </svg>
    );
  if (kind === "architecture")
    return (
      <svg aria-hidden viewBox="0 0 280 112" className={common} fill="none">
        {[
          [10, 14, "SSO"],
          [10, 66, "CRM"],
          [196, 40, "AUDIT"],
        ].map(([x, y, t]) => (
          <g key={t as string}>
            <rect x={x as number} y={y as number} width="74" height="32" rx="10" fill="#fff" stroke="#E9E3F3" />
            <text x={(x as number) + 37} y={(y as number) + 20} textAnchor="middle" className="fill-lx-ink/70 font-mono text-[9px]">{t}</text>
          </g>
        ))}
        <rect x="108" y="30" width="64" height="52" rx="16" fill="#7C3AED" fillOpacity=".12" stroke="#7C3AED" strokeOpacity=".4" />
        <text x="140" y="60" textAnchor="middle" className="fill-lx-violet text-[11px] font-semibold">LESS.</text>
        <path d="M84 30 C 96 30, 96 46, 108 46 M84 82 C 96 82, 96 66, 108 66 M172 56 L196 56" stroke="#8B5CF6" strokeOpacity=".6" />
      </svg>
    );
  if (kind === "cost")
    return (
      <svg aria-hidden viewBox="0 0 280 112" className={common} fill="none">
        <rect x="20" y="20" width="70" height="88" rx="10" fill={hex} fillOpacity=".7" />
        <rect x="20" y="64" width="70" height="44" rx="10" fill="#7C3AED" fillOpacity=".18" />
        <rect x="120" y="40" width="70" height="68" rx="10" fill={hex} fillOpacity=".7" />
        <rect x="220" y="40" width="50" height="68" rx="10" fill={hex} fillOpacity=".7" />
        <text x="55" y="12" textAnchor="middle" className="fill-lx-ink/60 font-mono text-[9px]">YEAR 1</text>
        <text x="155" y="32" textAnchor="middle" className="fill-lx-ink/60 font-mono text-[9px]">YEAR 2</text>
        <text x="245" y="32" textAnchor="middle" className="fill-lx-ink/60 font-mono text-[9px]">Y3</text>
      </svg>
    );
  if (kind === "roadmap")
    return (
      <svg aria-hidden viewBox="0 0 280 112" className={common} fill="none">
        <path d="M10 70 H270" stroke="#211A35" strokeOpacity=".12" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
        <path d="M10 70 H190" stroke="#7C3AED" strokeWidth="2" />
        {[
          [40, "WK 2"],
          [140, "WK 6"],
          [250, "WK 10"],
        ].map(([x, t], i) => (
          <g key={t as string}>
            <circle cx={x as number} cy="70" r="9" fill={i < 2 ? "#7C3AED" : "#fff"} stroke="#7C3AED" strokeWidth="2" />
            <text x={x as number} y="44" textAnchor="middle" className="fill-lx-ink/60 font-mono text-[9px]">{t}</text>
          </g>
        ))}
      </svg>
    );
  return (
    <div aria-hidden className="w-full max-w-[300px] rounded-2xl bg-[#211A35] p-4 font-mono text-[10.5px] leading-[1.7] text-white/80 shadow-xl md:ml-auto">
      <span className="text-[#B9A2FF]">POST</span> /v1/documents
      <br />
      <span className="text-white/40">{"{"}</span> <span className="text-[#F5B6E6]">&quot;source&quot;</span>: <span className="text-[#D8F8E8]">&quot;proposal.pdf&quot;</span>,
      <br />
      &nbsp;&nbsp;<span className="text-[#F5B6E6]">&quot;audiences&quot;</span>: [<span className="text-[#D8F8E8]">&quot;cto&quot;</span>, <span className="text-[#D8F8E8]">&quot;cfo&quot;</span>] <span className="text-white/40">{"}"}</span>
    </div>
  );
}
