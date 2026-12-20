"use client";

import { ArrowUpRight, CheckCircle2, ChevronDown, HelpCircle, Mic, ThumbsDown, ThumbsUp, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { DemoDataBadge, Pill, RoleChip, Section, SeverityPill } from "@/components/sim/ui";
import { FRICTION_CATEGORY_LABEL, fmtDateTime, fmtDuration } from "@/lib/sim/seed";
import type { ReaderQuestion } from "@/lib/sim/types";
import { cn } from "@/lib/utils";
import {
  furrowRecommendations,
  isGroundedAnswer,
  type Report,
  requestedExplanations,
  roleRows,
  sellerSuggestions,
} from "./model";

// ------------------------------------------------------------------ seller view

export function SellerView({ report }: { report: Report }) {
  const items = sellerSuggestions(report);
  return (
    <Section
      title="Seller view"
      description="Suggestions for the account team, written from behaviour only."
      badge={<DemoDataBadge />}
    >
      {items.length ? (
        <ul className="space-y-3">
          {items.map((s) => (
            <li key={s.id} className="border-l-2 border-lx-coral pl-3">
              <p className="text-[13px] leading-relaxed text-lx-ink">{s.text}</p>
              <p className="mt-0.5 text-[11px] text-lx-muted">{s.basis}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-lx-muted">Not enough reading activity for a suggestion yet.</p>
      )}
      <p className="mt-4 rounded-lg bg-lx-canvas px-3 py-2 text-[11px] leading-relaxed text-lx-muted">
        LESS. never infers a buyer’s intent or decision from behaviour. Suggestions describe what readers did and what
        might help.
      </p>
    </Section>
  );
}

// ------------------------------------------------------------------ most requested explanations

export function RequestedExplanations({ report }: { report: Report }) {
  const rows = requestedExplanations(report, 5);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Section title="Most requested explanations" description="Blocks readers selected and asked about.">
      <ol className="space-y-3.5">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate text-[13px] text-lx-ink" title={r.label}>
                {r.label}
              </p>
              <span className="shrink-0 text-xs tabular-nums text-lx-muted">
                {r.count} {r.count === 1 ? "question" : "questions"}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-lx-line/70" aria-hidden>
                <div className="h-full rounded-full bg-lx-accent" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
              <span className="w-24 shrink-0 truncate text-right text-[11px] text-lx-muted">{r.pageTitle}</span>
            </div>
            <p className="mt-1 truncate text-[11px] text-lx-muted">“{r.sample}”</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

// ------------------------------------------------------------------ questions by page

function FeedbackIcon({ q }: { q: ReaderQuestion }) {
  if (q.feedback === "helpful") return <ThumbsUp className="size-3.5 text-emerald-700" aria-label="Rated helpful" />;
  if (q.feedback === "not_helpful") return <ThumbsDown className="size-3.5 text-lx-accent-ink" aria-label="Rated not helpful" />;
  if (q.feedback === "unclear") return <HelpCircle className="size-3.5 text-lx-accent-ink" aria-label="Rated still unclear" />;
  return null;
}

function QuestionItem({ q, shared, showVersion }: { q: ReaderQuestion; shared: boolean; showVersion?: boolean }) {
  const grounded = isGroundedAnswer(q);
  return (
    <li className={cn("group px-5 py-3", q.origin === "live" && "bg-lx-canvas/70")}>
      <details>
        <summary className="flex cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-snug text-lx-ink">{q.text}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-lx-muted">
              {q.origin === "live" && <Pill tone="accent">Live</Pill>}
              {showVersion && <Pill tone={q.version === 1 ? "neutral" : "ink"}>v{q.version}</Pill>}
              {q.role ? <RoleChip role={q.role} size="xs" /> : <Pill>Reader</Pill>}
              <span>{fmtDateTime(q.askedAt)}</span>
              {q.channel === "voice" && (
                <span className="inline-flex items-center gap-0.5">
                  <Mic className="size-3" aria-hidden /> voice
                </span>
              )}
              {q.language !== "en" && <span className="uppercase">{q.language}</span>}
              {q.unresolved ? (
                <Pill className="bg-lx-rose text-[#A3241B] ring-0">Unresolved</Pill>
              ) : grounded ? (
                <span className="inline-flex items-center gap-0.5 text-emerald-700">
                  <CheckCircle2 className="size-3" aria-hidden /> Answered from source
                </span>
              ) : null}
              {shared && (
                <span className="inline-flex items-center gap-1 font-medium text-lx-ink">
                  <UserRoundCheck className="size-3" aria-hidden /> Sent to your team
                </span>
              )}
            </div>
          </div>
          <span className="flex shrink-0 items-center gap-2 pt-0.5">
            <FeedbackIcon q={q} />
            <ChevronDown className="size-3.5 text-lx-muted transition-transform group-open:rotate-180 [details[open]_&]:rotate-180" aria-hidden />
          </span>
        </summary>
        <p className="mt-2 rounded-lg border border-lx-line bg-white px-3 py-2 text-xs leading-relaxed text-lx-muted">
          <span className="font-medium text-lx-ink">Answer · </span>
          {q.answer}
        </p>
      </details>
    </li>
  );
}

export function QuestionsByPage({ report, previous }: { report: Report; previous?: Report }) {
  const all = previous
    ? [...report.questions, ...previous.questions].sort((a, b) => Date.parse(b.askedAt) - Date.parse(a.askedAt))
    : report.questions;
  const groups = report.snapshot.pages
    .map((p) => ({ page: p, qs: all.filter((q) => q.pageId === p.pageId) }))
    .filter((g) => g.qs.length)
    .sort((a, b) => {
      const live = (g: typeof a) => g.qs.some((q) => q.origin === "live");
      return Number(live(b)) - Number(live(a)) || b.qs.length - a.qs.length;
    });
  const [open, setOpen] = React.useState<Record<string, boolean>>({});

  return (
    <Section
      title="Questions by page"
      description={`Every question readers asked${previous ? ` in v${previous.version.version} and v${report.version.version}` : ""}, newest first. Questions from this session are tagged Live.`}
      badge={<DemoDataBadge />}
      flush
    >
      <div className="divide-y divide-lx-line">
        {groups.map(({ page, qs }) => {
          const expanded = open[page.pageId];
          const shown = expanded ? qs : qs.slice(0, 3);
          return (
            <div key={page.pageId}>
              <div className="flex items-center justify-between gap-3 bg-lx-canvas/50 px-5 py-2">
                <h3 className="text-[13px] font-semibold text-lx-ink">{page.pageTitle}</h3>
                <span className="text-[11px] tabular-nums text-lx-muted">
                  {qs.length} asked · {qs.filter((q) => q.unresolved).length} unresolved
                </span>
              </div>
              <ul className="divide-y divide-lx-line/70">
                {shown.map((q) => (
                  <QuestionItem key={q.id} q={q} shared={report.shared.has(q.id)} showVersion={!!previous} />
                ))}
              </ul>
              {qs.length > 3 && (
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [page.pageId]: !expanded }))}
                  className="w-full px-5 py-2 text-left text-xs font-medium text-lx-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lx-accent/40"
                >
                  {expanded ? "Show fewer" : `Show all ${qs.length}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ Furrow AI recommendations

/** In compare mode pass the earlier report as `basis`: questions come from it, resolution is judged as of `report`. */
export function FurrowRecommendations({ report, basis, brochureId }: { report: Report; basis?: Report; brochureId: string }) {
  const src = basis ?? report;
  const recs = furrowRecommendations(src, brochureId, report.version.version);
  const open = recs.filter((r) => !r.resolved);
  const resolved = recs.filter((r) => r.resolved);
  return (
    <Section
      title="Furrow AI recommendations"
      description="Reader questions linked to source friction, with a suggested treatment."
    >
      {open.length === 0 && <p className="text-[13px] text-lx-muted">No open recommendations for this version.</p>}
      <ol className="space-y-3">
        {open.slice(0, 5).map((r) => (
          <li key={r.id} className="rounded-lg border border-lx-line p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <SeverityPill severity={r.finding.severity} />
              <Pill>{FRICTION_CATEGORY_LABEL[r.finding.category]}</Pill>
              {r.unresolved > 0 && <span className="text-[11px] text-lx-muted">{r.unresolved} unresolved</span>}
            </div>
            <p className="mt-2 text-[13px] font-medium leading-snug text-lx-ink">{r.headline}</p>
            <p className="mt-1 flex gap-1.5 text-[13px] leading-snug text-lx-muted">
              <span aria-hidden className="text-lx-accent-ink">→</span>
              {r.action}
            </p>
            <Link
              href={r.href}
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-lx-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
            >
              Open in Studio <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
      {resolved.length > 0 && (
        <div className="mt-4 border-t border-lx-line pt-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">
            Addressed by v{report.version.version}
          </p>
          <ul className="space-y-1.5">
            {resolved.map((r) => (
              <li key={r.id} className="flex items-start gap-2 text-xs text-lx-muted">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-700" aria-hidden />
                <span>
                  {r.pageTitle}: {r.finding.title}
                  {r.questionCount > 0 && ` · ${r.questionCount} question${r.questionCount === 1 ? "" : "s"} in v${src.version.version}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------ per role

export function RoleEngagement({ report }: { report: Report }) {
  const rows = roleRows(report);
  const maxPages = Math.max(1, ...rows.map((r) => r.pagesViewed));
  return (
    <Section title="Engagement by stakeholder" description="One pseudonymous session per role in this sample." badge={<DemoDataBadge />} flush>
      <ul className="divide-y divide-lx-line">
        {rows.map((r) => (
          <li key={r.role} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 px-5 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <RoleChip role={r.role} size="xs" />
              <span className="truncate text-[11px] text-lx-muted">Top: {r.topPages.slice(0, 2).join(", ")}</span>
            </div>
            <span className="text-right text-xs tabular-nums text-lx-muted">
              {r.questions} q · <span className={r.unresolved ? "text-lx-accent-ink" : undefined}>{r.unresolved} open</span>
            </span>
            <div className="col-span-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-lx-line/70" aria-hidden>
                <div className="h-full rounded-full bg-lx-ink/80" style={{ width: `${(r.pagesViewed / maxPages) * 100}%` }} />
              </div>
              <span className="w-32 shrink-0 text-right text-[11px] tabular-nums text-lx-muted">
                {r.pagesViewed} page views · {fmtDuration(r.avgDwellSec)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
