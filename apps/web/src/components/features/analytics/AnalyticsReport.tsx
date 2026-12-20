"use client";

import { ArrowUpRight, Radio } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { DemoDataBadge, PageHeader, Section, SimButton, StatTile, type StatDelta, Tabs } from "@/components/sim/ui";
import { SHARE_PATH, fmtDate, pct } from "@/lib/sim/seed";
import { useBrochureVersions, useLiveVersion } from "@/lib/sim/store";
import { EngagementChart } from "./EngagementChart";
import { FrictionHeatStrip } from "./FrictionHeatStrip";
import { buildReport, delta, type Kpis, type Report } from "./model";
import { FurrowRecommendations, QuestionsByPage, RequestedExplanations, RoleEngagement, SellerView } from "./ReportParts";
import { useLiveReaderData } from "./useLiveReaderData";

type KpiKey = "views" | "engagedStakeholders" | "questions" | "groundedRate" | "helpRate" | "unresolved";

const KPI_DEF: { key: KpiKey; label: string; rate?: boolean; lowerIsBetter?: boolean; neutral?: boolean; hint: (k: Kpis) => string }[] = [
  { key: "views", label: "Page views", neutral: true, hint: (k) => `${k.sessions} reading sessions` },
  { key: "engagedStakeholders", label: "Engaged stakeholders", neutral: true, hint: () => "of 6 on the buying committee" },
  { key: "questions", label: "Questions asked", neutral: true, hint: (k) => (k.liveQuestions ? `${k.liveQuestions} live this session` : "via click-to-ask") },
  { key: "groundedRate", label: "Grounded answer rate", rate: true, hint: () => "answered from the source, cited" },
  { key: "helpRate", label: "Helpful rate", rate: true, hint: () => "of rated answers" },
  { key: "unresolved", label: "Unresolved", lowerIsBetter: true, hint: (k) => (k.sharedWithSeller ? `${k.sharedWithSeller} sent to your team` : "not answered or still unclear") },
];

function kpiDelta(def: (typeof KPI_DEF)[number], before: Kpis, after: Kpis): StatDelta | undefined {
  // Volume metrics depend on how many people read each version; don't colour them as good/bad.
  if (def.neutral) return undefined;
  const b = before[def.key];
  const a = after[def.key];
  if (def.rate) {
    const pts = Math.round((a - b) * 100);
    if (!pts) return undefined;
    return { value: `${pts > 0 ? "+" : "−"}${Math.abs(pts)} pts`, direction: pts > 0 ? "up" : "down", good: pts > 0, label: "vs v1" };
  }
  const d = delta(b, a);
  if (d == null || d === 0) return undefined;
  const up = d > 0;
  return {
    value: `${up ? "+" : "−"}${Math.abs(d)}%`,
    direction: up ? "up" : "down",
    good: def.lowerIsBetter ? !up : up,
    label: "vs v1",
  };
}

function fmtKpi(def: (typeof KPI_DEF)[number], k: Kpis) {
  return def.rate ? pct(k[def.key]) : String(k[def.key]);
}

function lede(report: Report, previous?: Report): string {
  const k = report.kpis;
  const top = [...report.snapshot.pages].sort((a, b) => b.frictionScore - a.frictionScore)[0];
  if (previous) {
    const p = previous.kpis;
    const pricingBefore = previous.snapshot.pages.find((x) => x.pageId === "pg_pricing")?.frictionScore ?? 0;
    const pricingAfter = report.snapshot.pages.find((x) => x.pageId === "pg_pricing")?.frictionScore ?? 0;
    return `After the v${report.version.version} revisions, unresolved questions went from ${p.unresolved} to ${k.unresolved} and the grounded answer rate from ${pct(p.groundedRate)} to ${pct(k.groundedRate)}. Pricing ${pricingAfter < pricingBefore ? "shows fewer reading signals than before" : "still shows the most reading signals"}. Small, comparable samples — read this as directional, not as proof of better comprehension.`;
  }
  const published = report.version.publishedAt ? ` since it was published on ${fmtDate(report.version.publishedAt)}` : "";
  return `${k.engagedStakeholders} stakeholder${k.engagedStakeholders === 1 ? "" : "s"} opened v${report.version.version}${published} and asked ${k.questions} question${k.questions === 1 ? "" : "s"}. ${pct(k.groundedRate)} were answered directly from the source with a citation; ${k.unresolved} remain unresolved.${top && top.frictionScore > 0 ? ` ${top.pageTitle} drew the most reading signals.` : ""}`;
}

export function AnalyticsReport({ brochureId }: { brochureId: string }) {
  const { data: live, ready } = useLiveReaderData();
  const versions = useBrochureVersions(brochureId);
  const liveVersion = useLiveVersion(brochureId);
  const current = liveVersion?.version ?? 2;
  const prevVersion = versions.filter((v) => v.version < current).at(-1)?.version;

  const [picked, setView] = React.useState<string>("compare");
  const view = prevVersion == null ? "current" : picked;
  const shownVersion = view === "previous" && prevVersion ? prevVersion : current;
  const compare = view === "compare" && prevVersion != null;

  const report = React.useMemo(
    () => buildReport(shownVersion, live, versions.find((v) => v.version === shownVersion)),
    [shownVersion, live, versions],
  );
  const previous = React.useMemo(
    () => (compare && prevVersion ? buildReport(prevVersion, live, versions.find((v) => v.version === prevVersion)) : undefined),
    [compare, prevVersion, live, versions],
  );

  const liveQs = report.questions.filter((q) => q.origin === "live");

  const tabs = [
    ...(prevVersion ? [{ id: "previous", label: `v${prevVersion}` }] : []),
    { id: "current", label: `v${current} · live` },
    ...(prevVersion ? [{ id: "compare", label: `Compare v${prevVersion} → v${current}` }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="LESS Analytics"
        title="How SRM Hospitals is reading the proposal"
        description={ready ? lede(report, previous) : "Loading reading activity…"}
        meta={
          <>
            <DemoDataBadge label="Demo data · fictional readers" />
            <span>{report.snapshot.periodLabel}</span>
            <span aria-hidden>·</span>
            <span>Pseudonymous, aggregated by role</span>
          </>
        }
        actions={
          <SimButton asChild variant="outline" size="sm">
            <Link href={SHARE_PATH} target="_blank">
              Open reader <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </SimButton>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs items={tabs} value={view} onValueChange={setView} variant="pill" aria-label="Brochure version" idBase="analytics-version" />
        {liveQs.length > 0 && (
          <p className="inline-flex items-center gap-2 text-xs text-lx-muted" role="status">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-lx-accent opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-lx-accent" />
            </span>
            <Radio className="size-3.5" aria-hidden /> Live: {liveQs.length} question{liveQs.length === 1 ? "" : "s"} from this session
          </p>
        )}
      </div>

      {liveQs[0] && (
        <div className="flex flex-col gap-1 rounded-xl border border-lx-coral/60 bg-white px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-lx-accent-ink">Just asked</span>
          <p className="min-w-0 flex-1 truncate text-sm text-lx-ink">“{liveQs[0].text}”</p>
          <span className="text-xs text-lx-muted">
            {report.version.pages.find((p) => p.id === liveQs[0]!.pageId)?.title} ·{" "}
            {liveQs[0].unresolved ? (report.shared.has(liveQs[0].id) ? "sent to your team" : "unresolved") : "answered from source"}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {KPI_DEF.map((d) => (
          <StatTile
            key={d.key}
            label={d.label}
            value={fmtKpi(d, report.kpis)}
            hint={previous && d.neutral ? `${d.hint(report.kpis)} · v${previous.version.version}: ${fmtKpi(d, previous.kpis)}` : d.hint(report.kpis)}
            delta={previous ? kpiDelta(d, previous.kpis, report.kpis) : undefined}
          />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <Section
            title="Where attention went"
            description={compare ? "Page views, v1 against the revised version." : "Page views across all reading sessions."}
            badge={<DemoDataBadge />}
          >
            <EngagementChart report={report} previous={previous} />
          </Section>
          <Section
            title="Reader friction signals"
            description="Revisits, active dwell, scroll reversals, re-opened explanations, questions and unhelpful ratings, per page."
            badge={<DemoDataBadge />}
          >
            <FrictionHeatStrip report={report} previous={previous} />
          </Section>
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-4">
          <SellerView report={report} />
          <RequestedExplanations report={report} />
        </div>
      </div>

      <QuestionsByPage report={report} previous={previous} />

      <div className="grid gap-6 lg:grid-cols-2">
        <FurrowRecommendations report={report} basis={previous} brochureId={brochureId} />
        <RoleEngagement report={report} />
      </div>

      <p className="pb-4 text-xs leading-relaxed text-lx-muted">
        Measurement principles: source friction (Furrow AI) is reported separately from reader behaviour; dwell time is
        never treated as proof of comprehension; before-and-after comparisons use small, comparable samples. All reader
        data on this page is simulated for the demo except questions tagged Live.
      </p>
    </div>
  );
}
