"use client";

import { ArrowRight, CheckCircle2, FileText, HelpCircle, Lightbulb, Scale } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import {
  DemoDataBadge,
  EvidenceList,
  PageHeader,
  Pill,
  RoleChip,
  Section,
  SimButton,
  StatusPill,
  Tabs,
} from "@/components/sim/ui";
import { BUYER, STAKEHOLDERS_BY_ROLE, fmtDateTime, pct, pageTitle } from "@/lib/sim/seed";
import { useBrochureVersions, useLiveVersion, useSimHydrated, useSimStore } from "@/lib/sim/store";
import { cn } from "@/lib/utils";
import { Convergence } from "./Convergence";
import { type Basis, BASIS_LABEL, buildCollective, readiness } from "./model";

// ------------------------------------------------------------------ the three treatments

const TREATMENT: Record<Basis, { cls: string; icon: typeof FileText; iconCls: string; tag: string }> = {
  source_fact: {
    cls: "border border-lx-line border-l-[3px] border-l-lx-ink bg-white",
    icon: FileText,
    iconCls: "text-lx-ink",
    tag: "text-lx-ink",
  },
  recommendation: {
    cls: "border border-lx-butter bg-lx-cream/70",
    icon: Lightbulb,
    iconCls: "text-[#7A4A06]",
    tag: "text-[#7A4A06]",
  },
  missing_information: {
    cls: "border border-dashed border-lx-coral bg-transparent",
    icon: HelpCircle,
    iconCls: "text-lx-accent-ink",
    tag: "text-lx-accent-ink",
  },
};

function BasisTag({ basis }: { basis: Basis }) {
  const t = TREATMENT[basis];
  const Icon = t.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.06em]", t.tag)}>
      <Icon className={cn("size-3", t.iconCls)} aria-hidden />
      {BASIS_LABEL[basis]}
    </span>
  );
}

function Item({ basis, children, className, done }: { basis: Basis; children: React.ReactNode; className?: string; done?: boolean }) {
  return (
    <div className={cn("rounded-lg px-3.5 py-3", TREATMENT[basis].cls, done && "opacity-60", className)}>
      <BasisTag basis={basis} />
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-lx-muted" aria-label="Legend">
      {(Object.keys(TREATMENT) as Basis[]).map((b) => (
        <span key={b} className="inline-flex items-center gap-2">
          <span className={cn("h-4 w-6 rounded", TREATMENT[b].cls)} aria-hidden />
          {b === "source_fact" ? "Source-backed fact" : b === "recommendation" ? "LESS. recommendation" : "Missing from the source"}
        </span>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ view

export function CollectiveView({ brochureId }: { brochureId: string }) {
  const hydrated = useSimHydrated();
  const liveQuestions = useSimStore((s) => s.liveQuestions);
  const versions = useBrochureVersions(brochureId);
  const live = useLiveVersion(brochureId);
  const latest = versions.at(-1)?.version ?? 2;
  const liveVersion = live?.version ?? 2;

  const [picked, setPicked] = React.useState<"v1" | "now">("v1");
  const asOf = picked === "v1" ? 1 : liveVersion;
  const view = React.useMemo(
    () => buildCollective(asOf, hydrated ? liveQuestions.filter((q) => q.brochureId === brochureId && q.version === asOf) : []),
    [asOf, hydrated, liveQuestions, brochureId],
  );
  const nextVersion = picked === "v1" ? 2 : latest + 1;
  const openActions = view.actions.filter((a) => !a.done);
  const studioHref = `/app/brochures/${encodeURIComponent(brochureId)}/studio?from=collective&actions=${openActions.map((a) => a.id).join(",")}`;
  const cta = (variant: "accent" | "primary") => (
    <SimButton asChild variant={variant}>
      <Link href={studioHref}>
        {picked === "v1" ? "Create v2 with these improvements" : `Create v${nextVersion} with the remaining improvements`}
        <ArrowRight aria-hidden />
      </Link>
    </SimButton>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Collective intelligence"
        title={`Where the ${BUYER.split(" ")[0]} buying committee stands`}
        description="Six stakeholders read the same proposal through their own lens. This is what they share, where they differ, and what is still missing before a decision."
        meta={
          <>
            <DemoDataBadge label="Demo data · fictional stakeholders" />
            <span>Aggregated by role · no individual tracking</span>
          </>
        }
        actions={openActions.length ? cta("accent") : undefined}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          variant="pill"
          aria-label="Point in time"
          idBase="collective-asof"
          value={picked}
          onValueChange={(v) => setPicked(v as "v1" | "now")}
          items={[
            { id: "v1", label: "After v1 reading" },
            { id: "now", label: `Now · v${liveVersion} live` },
          ]}
        />
        <Legend />
      </div>

      <Section
        title="Convergence"
        description={
          picked === "v1"
            ? `Readiness ${pct(view.readiness)} after the first round of reading. Gaps in payback, usage pricing and data residency hold the committee back.`
            : `Readiness moved from ${pct(readiness(1))} to ${pct(view.readiness)} after the revisions. Adoption targets and seat phasing are still open.`
        }
        badge={<DemoDataBadge />}
      >
        <Convergence view={view} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Shared priorities" description="Themes more than one stakeholder cares about, with the passages they rely on.">
          <ul className="space-y-2.5">
            {view.sharedPriorities.map((p) => (
              <li key={p.theme}>
                <Item basis="source_fact">
                  <p className="text-[13px] font-medium text-lx-ink">{p.theme}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {p.roles.map((r) => (
                      <RoleChip key={r} role={r} size="xs" />
                    ))}
                  </div>
                  <EvidenceList chunkIds={p.evidence} className="mt-2" />
                </Item>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Conflicting expectations" description="Where the source disagrees with itself, or stakeholders want different things.">
          <ul className="space-y-2.5">
            {view.conflicts.map((c) => (
              <li key={c.id}>
                <Item basis={c.kind === "source" ? "source_fact" : "missing_information"} done={!c.open}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex items-center gap-1.5 text-[13px] font-medium text-lx-ink">
                      <Scale className="size-3.5 shrink-0 text-lx-muted" aria-hidden />
                      {c.title}
                    </p>
                    {c.open ? (
                      <Pill>{c.kind === "source" ? "In the source" : "Between stakeholders"}</Pill>
                    ) : (
                      <Pill tone="success">Resolved in v{c.closedInVersion}</Pill>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-lx-muted">{c.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    {c.roles.map((r) => (
                      <RoleChip key={r} role={r} size="xs" />
                    ))}
                  </div>
                  {!c.open && c.resolution && <p className="mt-2 text-xs text-emerald-800">{c.resolution}</p>}
                </Item>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section title="Stakeholder by stakeholder" description="Each role’s priority and the concern that remains (blueprint §10.2)." flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="border-b border-lx-line text-left text-xs text-lx-muted">
                <th scope="col" className="px-5 py-2.5 font-medium">Stakeholder</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Priority</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Unresolved concern</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lx-line">
              {view.rows.map((r) => (
                <tr key={r.role}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <RoleChip role={r.role} size="xs" />
                      <span className="truncate text-xs text-lx-muted">{STAKEHOLDERS_BY_ROLE[r.role].person.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-lx-ink">{r.priority}</td>
                  <td className={cn("px-3 py-3", r.status === "addressed" ? "text-lx-muted line-through decoration-lx-muted/40" : "text-lx-ink")}>
                    {r.concern}
                  </td>
                  <td className="px-5 py-3 text-right">{r.status && <StatusPill status={r.status} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Unmet requirements" description="The source does not establish these.">
          {view.unmet.length === 0 ? (
            <p className="text-[13px] text-lx-muted">None — every requirement has at least partial evidence.</p>
          ) : (
            <ul className="space-y-2.5">
              {view.unmet.map((r) => (
                <li key={r.id}>
                  <Item basis="missing_information">
                    <p className="text-[13px] font-medium text-lx-ink">{r.text}</p>
                    <p className="mt-1 text-xs leading-snug text-lx-muted">{r.rationale}</p>
                    <RoleChip role={r.role} size="xs" className="mt-2" />
                  </Item>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Areas needing evidence" description="Partly covered: the source says something, but not enough.">
          <ul className="space-y-2.5">
            {view.needsEvidence.map((r) => (
              <li key={r.id}>
                <Item basis="source_fact">
                  <p className="text-[13px] font-medium text-lx-ink">{r.text}</p>
                  <p className="mt-1 text-xs leading-snug text-lx-muted">{r.rationale}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <RoleChip role={r.role} size="xs" />
                    <EvidenceList chunkIds={r.now.evidence} />
                  </div>
                </Item>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Questions still unanswered" description="Asked by readers; the document could not answer." badge={<DemoDataBadge />}>
          {view.unanswered.length === 0 ? (
            <p className="text-[13px] text-lx-muted">No open questions.</p>
          ) : (
            <ul className="space-y-2.5">
              {view.unanswered.slice(0, 6).map((q) => (
                <li key={q.id}>
                  <Item basis="missing_information">
                    <p className="text-[13px] text-lx-ink">“{q.text}”</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-lx-muted">
                      {q.origin === "live" && <Pill tone="accent">Live</Pill>}
                      {q.role && <RoleChip role={q.role} size="xs" />}
                      <span>{pageTitle(q.pageId)}</span>
                      <span aria-hidden>·</span>
                      <span>{fmtDateTime(q.askedAt)}</span>
                    </div>
                  </Item>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section
        title="Recommended actions before the decision"
        description="What the author could add so the committee can decide on the same facts."
        actions={openActions.length ? <span className="hidden text-xs text-lx-muted sm:inline">{openActions.length} open</span> : undefined}
      >
        <ol className="grid gap-3 md:grid-cols-2">
          {view.actions.map((a, i) => (
            <li key={a.id}>
              <Item basis={a.basis} done={a.done} className="h-full">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] font-semibold text-lx-ink">
                    <span className="mr-1.5 font-mono text-[11px] text-lx-muted">{String(i + 1).padStart(2, "0")}</span>
                    {a.title}
                  </p>
                  {a.done && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-700">
                      <CheckCircle2 className="size-3.5" aria-hidden /> Done in v{a.doneInVersion}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[13px] leading-snug text-lx-muted">{a.detail}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {a.roles.map((r) => (
                    <RoleChip key={r} role={r} size="xs" />
                  ))}
                  {a.questionIds.length > 0 && (
                    <span className="ml-1 text-[11px] text-lx-muted">
                      {a.questionIds.length} reader question{a.questionIds.length === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </Item>
            </li>
          ))}
        </ol>
        {openActions.length > 0 && (
          <div className="mt-5 flex flex-col gap-3 rounded-xl bg-lx-canvas px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-lx-ink">
              {openActions.length} improvement{openActions.length === 1 ? "" : "s"} can be drafted in Studio. Numbers and
              commitments are checked against the source before you publish.
            </p>
            {cta("primary")}
          </div>
        )}
      </Section>
    </div>
  );
}
