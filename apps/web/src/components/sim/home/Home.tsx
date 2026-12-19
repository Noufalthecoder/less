"use client";

import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  FileSearch,
  FileText,
  LayoutTemplate,
  type LucideIcon,
  MessageSquareText,
  PenLine,
  Send,
  Sparkles,
  Upload,
  Users,
  Waves,
} from "lucide-react";
import Link from "next/link";
import { DemoDataBadge, PageHeader, Pill, RoleChip, Section, SimButton, StatTile } from "@/components/sim/ui";
import {
  ACTIVITY,
  ANALYTICS_V1,
  ANALYTICS_V2,
  BROCHURE_ID,
  BUYER,
  DOC_ID,
  FRICTION_FINDINGS,
  REQUIREMENTS,
  ROLE_IDS,
  SELLER,
  SESSIONS,
  SHARE_PATH,
  SOURCE_DOCUMENT,
  fmtDate,
  fmtDateTime,
  pct,
} from "@/lib/sim/seed";
import { AUTHOR, PROPOSAL_SHORT_TITLE } from "@/lib/sim/constants";
import { useLiveVersion, useReaderQuestions, useSimHydrated } from "@/lib/sim/store";
import type { ActivityKind } from "@/lib/sim/types";
import { cn } from "@/lib/utils";
import { BringContentIn } from "./BringContentIn";

const ACTIVITY_ICON: Record<ActivityKind, LucideIcon> = {
  upload: Upload,
  analysis: FileSearch,
  friction: Waves,
  generate: Sparkles,
  edit: PenLine,
  publish: Send,
  reader: Users,
  question: MessageSquareText,
  insight: Sparkles,
};

const QUICK_LINKS: { href: string; title: string; text: string; icon: LucideIcon }[] = [
  { href: `/app/documents/${DOC_ID}/intelligence`, title: "Document intelligence", text: "Requirements, gaps and evidence for 6 stakeholders", icon: FileSearch },
  { href: `/app/documents/${DOC_ID}/friction`, title: "Furrow source friction", text: "Where readers are likely to stall, and why", icon: Waves },
  { href: `/app/brochures/${BROCHURE_ID}/studio`, title: "Studio", text: "Edit pages by hand or with a prompt", icon: LayoutTemplate },
  { href: `/app/brochures/${BROCHURE_ID}/publish`, title: "Publish & share", text: "One link with role entry paths", icon: Send },
  { href: `/app/brochures/${BROCHURE_ID}/analytics`, title: "Analytics", text: "Engagement, questions and reader friction", icon: BarChart3 },
  { href: `/app/brochures/${BROCHURE_ID}/collective`, title: "Collective insight", text: "Shared priorities, conflicts, next actions", icon: Users },
];

function PipelineStep({ done, title, detail, demo, last }: { done: boolean; title: string; detail: React.ReactNode; demo?: boolean; last?: boolean }) {
  return (
    <li className="relative flex min-w-0 gap-3 sm:flex-col sm:gap-2">
      {!last && <span aria-hidden className="absolute left-[11px] top-7 h-[calc(100%-12px)] w-px bg-lx-line sm:left-7 sm:top-[11px] sm:h-px sm:w-[calc(100%-20px)]" />}
      <span className={cn("relative z-10 grid size-6 shrink-0 place-items-center rounded-full", done ? "bg-lx-ink text-white" : "border border-lx-line bg-white text-lx-muted")}>
        <Check className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0 pb-4 sm:pb-0">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-lx-ink">
          {title}
          {demo && <DemoDataBadge />}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-lx-muted">{detail}</span>
      </span>
    </li>
  );
}

export function SimHome() {
  const hydrated = useSimHydrated();
  const live = useLiveVersion();
  const questions = useReaderQuestions();
  const liveVersion = hydrated ? (live?.version ?? 2) : 2;
  const livePages = hydrated ? (live?.pages.length ?? 9) : 9;
  const liveQs = hydrated ? questions.filter((q) => q.origin === "live").length : 0;
  const gaps = REQUIREMENTS.filter((r) => r.status === "gap").length;
  const openGaps = REQUIREMENTS.filter((r) => r.status === "gap" && !(r.afterRevision?.status === "addressed")).length;
  const engaged = new Set(SESSIONS.map((s) => s.role)).size;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Home"
        title={`Welcome back, ${AUTHOR.name.split(" ")[0]}`}
        description={`Your proposal for ${BUYER} is live. Here is where it stands, and what readers are telling you.`}
        actions={
          <>
            <SimButton asChild>
              <a href={SHARE_PATH} target="_blank" rel="noreferrer">
                Open live reader <ArrowUpRight aria-hidden />
              </a>
            </SimButton>
            <SimButton asChild variant="primary">
              <Link href={`/app/brochures/${BROCHURE_ID}/studio`}>
                Open Studio <ArrowRight aria-hidden />
              </Link>
            </SimButton>
          </>
        }
      />

      {/* Hero: the Northwind proposal */}
      <section aria-labelledby="hero-title" className="overflow-hidden rounded-xl border border-lx-line bg-white">
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <span aria-hidden className="hidden size-12 shrink-0 place-items-center rounded-lg border border-lx-line bg-lx-canvas sm:grid">
              <FileText className="size-5 text-lx-accent-ink" />
            </span>
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-lx-muted">
                <span>
                  {BUYER} × {SELLER}
                </span>
                <span aria-hidden>·</span>
                <span>{SOURCE_DOCUMENT.pageCount}-page PDF</span>
                <span aria-hidden className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Uploaded {fmtDate(SOURCE_DOCUMENT.uploadedAt)}</span>
              </div>
              <h2 id="hero-title" className="text-lg font-semibold leading-snug tracking-[-0.01em] text-lx-ink sm:text-xl">
                {PROPOSAL_SHORT_TITLE}
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {ROLE_IDS.map((r) => (
                  <RoleChip key={r} role={r} size="xs" />
                ))}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <SimButton asChild size="sm">
              <Link href={`/app/documents/${DOC_ID}/intelligence`}>Intelligence</Link>
            </SimButton>
            <SimButton asChild size="sm">
              <Link href={`/app/brochures/${BROCHURE_ID}/analytics`}>Analytics</Link>
            </SimButton>
            <SimButton asChild size="sm" variant="subtle">
              <Link href={`/app/brochures/${BROCHURE_ID}/versions`}>v{liveVersion} · Versions</Link>
            </SimButton>
          </div>
        </div>

        <ol aria-label="Pipeline status" className="grid grid-cols-1 border-t border-lx-line bg-lx-canvas/50 px-5 pt-5 sm:grid-cols-4 sm:gap-4 sm:px-6 sm:pb-5">
          <PipelineStep done title="Ingested" detail={`${SOURCE_DOCUMENT.pageCount} pages · ${SOURCE_DOCUMENT.sections.length - 1} sections`} />
          <PipelineStep done title="Analysed" detail={`${REQUIREMENTS.length} requirements · ${gaps} gaps · ${FRICTION_FINDINGS.length} friction points`} />
          <PipelineStep done title={`Brochure v${liveVersion} published`} detail={`${livePages} pages · same link since v1`} />
          <PipelineStep done demo last title={`${engaged} stakeholders engaged`} detail={`${SESSIONS.length} sessions · ${questions.length} questions`} />
        </ol>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile demo label="Questions asked" value={questions.length} hint={liveQs ? `${liveQs} in this session` : "across v1 and v2"} icon={<MessageSquareText />} />
        <StatTile
          demo
          label="Unresolved in v2"
          value={ANALYTICS_V2.totals.unresolved}
          delta={{ value: `${ANALYTICS_V2.totals.unresolved - ANALYTICS_V1.totals.unresolved}`, direction: "down", good: true, label: "vs v1" }}
        />
        <StatTile
          demo
          label="Help rate, v2"
          value={pct(ANALYTICS_V2.totals.helpRate)}
          delta={{ value: `+${Math.round((ANALYTICS_V2.totals.helpRate - ANALYTICS_V1.totals.helpRate) * 100)} pts`, direction: "up", good: true, label: "vs v1" }}
        />
        <StatTile label="Open requirement gaps" value={openGaps} hint={`${gaps - openGaps} of ${gaps} closed in v2`} />
      </div>

      <BringContentIn />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section title="Recent activity" badge={<DemoDataBadge />} flush>
          <ul className="divide-y divide-lx-line">
            {ACTIVITY.slice(0, 8).map((e) => {
              const Icon = ACTIVITY_ICON[e.kind];
              const body = (
                <>
                  <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-lx-canvas text-lx-muted ring-1 ring-inset ring-lx-line">
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] leading-snug">
                    <span className="font-medium text-lx-ink">{e.actor}</span> <span className="text-lx-muted">{e.text}</span>
                  </span>
                  <time dateTime={e.at} className="shrink-0 whitespace-nowrap pt-0.5 text-[11.5px] tabular-nums text-lx-muted">
                    {fmtDateTime(e.at)}
                  </time>
                </>
              );
              return (
                <li key={e.id}>
                  {e.href ? (
                    <Link href={e.href} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-lx-canvas/60 focus-visible:bg-lx-canvas focus-visible:outline-none">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-start gap-3 px-5 py-3">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Jump to" flush>
          <ul className="divide-y divide-lx-line">
            {QUICK_LINKS.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-lx-canvas/60 focus-visible:bg-lx-canvas focus-visible:outline-none">
                  <q.icon className="size-4 shrink-0 text-lx-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-lx-ink">{q.title}</span>
                    <span className="block truncate text-xs text-lx-muted">{q.text}</span>
                  </span>
                  <ArrowRight className="size-3.5 shrink-0 text-lx-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-lx-line px-5 py-3 text-xs text-lx-muted">
            <Pill className="mr-1.5">Live link</Pill>
            <span className="font-mono">{SHARE_PATH}</span>
          </div>
        </Section>
      </div>
    </div>
  );
}
