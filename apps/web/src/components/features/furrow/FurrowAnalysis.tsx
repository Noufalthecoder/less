"use client";

import { CheckCircle2, ChevronDown, ChevronRight, ScanSearch } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import { DemoDataBadge } from "@/components/sim/ui/DemoDataBadge";
import { SeverityPill } from "@/components/sim/ui/Pills";
import { RoleChip } from "@/components/sim/ui/RoleChip";
import { useFindingStatus, useSimHydrated, useSimStore } from "@/lib/sim/store";
import type { FindingStatus } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { FOCUS_RING } from "../intelligence/DocHeader";
import { FindingDrawer } from "./FindingDrawer";
import { CategoryBars, PageStrip, ReadinessBars, SeverityDonut } from "./FurrowCharts";
import { CATEGORY_SINGULAR, type FurrowCategory, type FurrowDataset, type FurrowFinding, byPriority, countByCategory, isAddressed } from "./model";

const TOP_N = 3;

/** /app/documents/[docId]/furrow — one short page: KPIs, three chart tiles, the top findings, a drawer. */
export function FurrowAnalysis({ dataset }: { dataset: FurrowDataset }) {
  useSimHydrated();
  const pathname = usePathname() ?? "";
  const params = useSearchParams();
  const statusOf = useFindingStatus();
  const setFindingStatus = useSimStore((s) => s.setFindingStatus);

  const requested = params?.get("finding") ?? null;
  const [selected, setSelected] = useState<string | null>(requested && dataset.findings.some((f) => f.id === requested) ? requested : null);
  const [category, setCategory] = useState<FurrowCategory | null>(null);
  const [expanded, setExpanded] = useState(false);

  const { findings } = dataset;
  const number = useMemo(() => new Map(findings.map((f, i) => [f.id, i + 1])), [findings]);
  const addressed = useCallback((f: FurrowFinding) => isAddressed(f, statusOf(f.id)), [statusOf]);

  const high = findings.filter((f) => f.severity === 3).length;
  const open = findings.filter((f) => !addressed(f)).length;
  const resolved = findings.filter((f) => statusOf(f.id) === "resolved").length;
  const dismissed = findings.filter((f) => statusOf(f.id) === "dismissed").length;
  const fixed = findings.filter((f) => f.fixedInVersion != null).length;
  const rewrites = findings.filter((f) => f.suggestedRewrite).length;

  const categories = useMemo(() => countByCategory(findings), [findings]);
  const ranked = useMemo(() => byPriority(findings.filter((f) => !category || f.category === category)), [findings, category]);
  const shown = expanded ? ranked : ranked.slice(0, TOP_N);
  const current = selected ? (findings.find((f) => f.id === selected) ?? null) : null;

  const select = (id: string | null) => {
    setSelected(id);
    // Keep ?finding= in sync so a finding can be linked (tour, Studio) without a history entry per click.
    window.history.replaceState(window.history.state, "", id ? `${pathname}?finding=${encodeURIComponent(id)}` : pathname);
  };
  const pickCategory = (c: FurrowCategory | null) => {
    setCategory((prev) => (prev === c ? null : c));
    setExpanded(false);
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-lx-cream text-lx-accent-ink" aria-hidden>
            <ScanSearch className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] leading-tight font-semibold tracking-[-0.01em] text-lx-ink">Furrow analysis</h2>
            <p className="mt-0.5 text-[13px] text-lx-muted">Review potential friction before publishing. Signals, not proof of confusion.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DemoDataBadge label="Sample analysis" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-medium text-emerald-800">
            <CheckCircle2 className="size-3.5" aria-hidden /> Analysis complete
          </span>
        </div>
      </div>

      {/* KPI row */}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Findings" value={findings.length} hint={`across ${dataset.pageCount} pages`} />
        <Kpi label="High priority" value={high} tone="bad" hint="fix before publishing" />
        <Kpi label="Unresolved" value={open} hint={resolved || dismissed ? `${resolved} resolved · ${dismissed} dismissed` : "awaiting review"} />
        {dataset.doneKpi === "fixed" ? (
          <Kpi label="Fixed" value={fixed} tone="good" hint="in brochure v2" />
        ) : (
          <Kpi label="Rewrites ready" value={rewrites} tone="good" hint="checked against the source" />
        )}
      </dl>

      {/* Chart row */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <SeverityDonut findings={findings} />
        <CategoryBars findings={findings} active={category} onPick={(c) => pickCategory(c)} />
        <ReadinessBars rows={dataset.readiness} />
      </div>
      <PageStrip
        findings={findings}
        pageCount={dataset.pageCount}
        onPage={(p) => {
          const first = byPriority(findings.filter((f) => f.page === p))[0];
          if (first) select(first.id);
        }}
      />

      {/* Review findings */}
      <section aria-labelledby="furrow-review" className="rounded-xl border border-lx-line bg-white">
        <div className="border-b border-lx-line px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="furrow-review" className="text-sm font-semibold text-lx-ink">
              Review findings
            </h2>
            <span className="text-[12px] text-lx-muted">Highest priority first · click a finding for the fix</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            <Chip on={!category} onClick={() => pickCategory(null)} label="All" count={findings.length} />
            {categories.map((c) => (
              <Chip key={c.id} on={category === c.id} onClick={() => pickCategory(c.id)} label={c.label} count={c.count} />
            ))}
          </div>
        </div>

        <ol className="divide-y divide-lx-line">
          {shown.map((f) => (
            <FindingRow key={f.id} finding={f} n={number.get(f.id) ?? 0} status={statusOf(f.id)} onOpen={() => select(f.id)} />
          ))}
        </ol>

        {ranked.length > TOP_N && (
          <div className="border-t border-lx-line p-3">
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-expanded={expanded}
              className={cn(
                "flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-lx-line bg-lx-canvas/60 text-[13px] font-medium text-lx-ink transition-colors hover:bg-lx-cream/60",
                FOCUS_RING,
              )}
            >
              {expanded ? "Show top 3" : `View all ${ranked.length} findings`}
              <ChevronDown className={cn("size-4 text-lx-muted transition-transform", expanded && "rotate-180")} aria-hidden />
            </button>
          </div>
        )}
      </section>

      <FindingDrawer
        dataset={dataset}
        finding={current}
        number={current ? (number.get(current.id) ?? 0) : 0}
        status={current ? statusOf(current.id) : "open"}
        onStatus={(s: FindingStatus) => current && setFindingStatus(current.id, s)}
        onClose={() => select(null)}
      />
    </div>
  );
}

function Kpi({ label, value, hint, tone }: { label: string; value: number; hint: string; tone?: "good" | "bad" }) {
  return (
    <div className="min-w-0 rounded-xl border border-lx-line bg-white px-4 py-3">
      <dt className="text-[12px] font-medium text-lx-muted">{label}</dt>
      <dd className={cn("mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em]", tone === "bad" ? "text-[#B0241C]" : tone === "good" ? "text-emerald-700" : "text-lx-ink")}>
        {value}
      </dd>
      <dd className="mt-1.5 truncate text-[11.5px] text-lx-muted">{hint}</dd>
    </div>
  );
}

function Chip({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-colors",
        on ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line bg-white text-lx-ink/80 hover:border-[#E4D5B7] hover:bg-lx-canvas",
        FOCUS_RING,
      )}
    >
      {label}
      <span className={cn("tabular-nums", on ? "text-white/70" : "text-lx-muted")}>· {count}</span>
    </button>
  );
}

function FindingRow({ finding: f, n, status, onOpen }: { finding: FurrowFinding; n: number; status: FindingStatus; onOpen: () => void }) {
  const state =
    status === "resolved" ? { label: "Resolved", cls: "text-emerald-700" } : status === "dismissed" ? { label: "Dismissed", cls: "text-lx-muted" } : f.fixedInVersion != null ? { label: `Fixed in v${f.fixedInVersion}`, cls: "text-emerald-700" } : null;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn("group grid w-full grid-cols-[28px_minmax(0,1fr)_16px] gap-x-3 px-4 py-3.5 text-left transition-colors hover:bg-lx-canvas/70 sm:px-5", FOCUS_RING, "focus-visible:ring-inset")}
      >
        <span className="pt-0.5 font-mono text-[12px] text-lx-muted tabular-nums">{String(n).padStart(2, "0")}</span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("text-[14px] font-semibold text-lx-ink", status !== "open" && "text-lx-ink/60")}>{f.title}</span>
            <SeverityPill severity={f.severity} />
          </span>
          <span className="mt-1 line-clamp-2 block text-[12.5px] leading-relaxed text-lx-muted">{f.explanation}</span>
          <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-lx-muted">
            <span>{CATEGORY_SINGULAR[f.category]}</span>
            <span aria-hidden>·</span>
            <span>
              Page {f.page} · {f.section}
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              {f.roles.slice(0, 3).map((r) => (
                <RoleChip key={r.label} role={r.tint} label={r.label} size="xs" showIcon={false} />
              ))}
            </span>
            {state && (
              <>
                <span aria-hidden>·</span>
                <span className={cn("font-medium", state.cls)}>{state.label}</span>
              </>
            )}
          </span>
        </span>
        <ChevronRight className="mt-1 size-4 text-lx-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
      </button>
    </li>
  );
}
