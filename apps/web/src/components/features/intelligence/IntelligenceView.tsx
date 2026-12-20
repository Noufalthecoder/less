"use client";

import { type ReactNode, useMemo, useState } from "react";

import { STAKEHOLDERS } from "@/lib/sim/seed/stakeholders";
import type { RequirementStatus, StakeholderRoleId } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { CONFLICTS, GAPS, REQUIREMENTS } from "./data";
import { FOCUS_RING } from "./DocHeader";
import { EvidencePanel } from "./EvidencePanel";
import { ConflictsPanel, GapsPanel } from "./GapsAndConflicts";
import { STATUS_META } from "./meta";
import { type MatrixView, RequirementMatrix, type RoleInfo, effective } from "./RequirementMatrix";

const ROLE_INFO = Object.fromEntries(
  STAKEHOLDERS.map((s) => [s.role, { label: s.label, person: s.person.name, priorities: s.priorities }]),
) as Record<StakeholderRoleId, RoleInfo>;

const REQ_BY_ID = Object.fromEntries(REQUIREMENTS.map((r) => [r.id, r]));

export function IntelligenceView({ docId, badge }: { docId: string; badge?: ReactNode }) {
  const [view, setView] = useState<MatrixView>("source");
  const [status, setStatus] = useState<RequirementStatus | "all">("all");

  const counts = useMemo(() => {
    const c: Record<RequirementStatus, number> = { addressed: 0, partial: 0, gap: 0 };
    for (const r of REQUIREMENTS) c[effective(r, view).status] += 1;
    return c;
  }, [view]);
  const cited = useMemo(() => new Set(REQUIREMENTS.flatMap((r) => effective(r, view).evidence)).size, [view]);

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-lx-ink">Stakeholder requirement mapping</h2>
            {badge}
          </div>
          <p className="mt-1 text-[13.5px] leading-relaxed text-lx-muted">
            What each person on SRM Hospitals&apos; buying committee needs to know, and whether the proposal establishes it. Every status links to the exact
            passage behind it.
          </p>
        </div>
        <div role="radiogroup" aria-label="Analysis basis" className="inline-flex shrink-0 self-start rounded-lg border border-lx-line bg-white p-0.5 lg:self-auto">
          {(
            [
              ["source", "Original source"],
              ["revised", "With v2 addendum"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-8 rounded-md px-3 text-[12.5px] font-medium transition-colors",
                view === v ? "bg-lx-ink text-white" : "text-lx-muted hover:text-lx-ink",
                FOCUS_RING,
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* summary + status filter */}
      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
        <FilterChip active={status === "all"} onClick={() => setStatus("all")}>
          All <span className="tabular-nums">{REQUIREMENTS.length}</span>
        </FilterChip>
        {(["addressed", "partial", "gap"] as const).map((s) => (
          <FilterChip key={s} active={status === s} onClick={() => setStatus(status === s ? "all" : s)}>
            <span aria-hidden className={cn("text-[9px]", STATUS_META[s].text)}>
              {STATUS_META[s].symbol}
            </span>
            {STATUS_META[s].label === "Gap" ? "Gaps" : STATUS_META[s].label} <span className="tabular-nums">{counts[s]}</span>
          </FilterChip>
        ))}
        <span className="ml-auto hidden text-[12px] text-lx-muted sm:block">
          {cited} source passages cited · {ROLE_ORDER_COUNT} stakeholders
        </span>
      </div>

      <div className="mt-4">
        <RequirementMatrix docId={docId} requirements={REQUIREMENTS} roles={ROLE_INFO} view={view} statusFilter={status} />
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <GapsPanel docId={docId} gaps={GAPS} requirementsById={REQ_BY_ID} view={view} />
        <div className="space-y-5">
          <ConflictsPanel docId={docId} conflicts={CONFLICTS} view={view} />
          <EvidencePanel docId={docId} />
        </div>
      </div>
    </div>
  );
}

const ROLE_ORDER_COUNT = STAKEHOLDERS.length;

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] transition-colors",
        active ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line bg-white text-lx-ink/80 hover:border-[#c3c8d9]",
        FOCUS_RING,
      )}
    >
      {children}
    </button>
  );
}
