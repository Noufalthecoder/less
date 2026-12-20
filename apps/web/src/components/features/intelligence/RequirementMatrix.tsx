"use client";

import type { Requirement, RequirementStatus, StakeholderRoleId } from "@/lib/sim/types";
import { TINT, roleById } from "@/components/home/roles";
import { StatusPill } from "@/components/sim/ui/Pills";
import { cn } from "@/lib/utils";

import { ROLE_ORDER, STATUS_META } from "./meta";
import { SourceRef } from "./SourceRef";

export type MatrixView = "source" | "revised";

/** Landing role tile (icon + warm tint) for a SRM Hospitals stakeholder role. */
export function RoleTile({ role, size = "md" }: { role: StakeholderRoleId; size?: "sm" | "md" }) {
  const r = roleById(role);
  const t = TINT[r.tint];
  const Icon = r.icon;
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-lg", t.bg, t.ink, size === "md" ? "size-9" : "size-6 rounded-md")}
    >
      <Icon className={size === "md" ? "size-4" : "size-3"} />
    </span>
  );
}

export interface RoleInfo {
  label: string;
  person: string;
  priorities: string[];
}

/** Effective status/evidence for the chosen view (original source vs after the author's v2 addendum). */
export function effective(r: Requirement, view: MatrixView): { status: RequirementStatus; evidence: string[]; note: string | null } {
  if (view === "revised" && r.afterRevision) {
    return { status: r.afterRevision.status, evidence: r.afterRevision.evidence, note: r.afterRevision.note };
  }
  return { status: r.status, evidence: r.evidence, note: null };
}


/**
 * Stakeholder requirement mapping (§5.2): one row per buying-committee role, one cell per
 * requirement LESS. inferred for that role, with status and the source passages behind it.
 */
export function RequirementMatrix({
  docId,
  requirements,
  roles,
  view,
  statusFilter,
}: {
  docId: string;
  requirements: Requirement[];
  roles: Record<StakeholderRoleId, RoleInfo>;
  view: MatrixView;
  statusFilter: RequirementStatus | "all";
}) {
  return (
    <div role="table" aria-label="Stakeholder requirement matrix" className="overflow-hidden rounded-xl border border-lx-line bg-white">
      <div role="rowgroup" className="hidden border-b border-lx-line bg-lx-canvas/60 md:block">
        <div role="row" className="grid grid-cols-[190px_1fr] gap-0 px-4 py-2.5">
          <span role="columnheader" className="text-[10px] font-medium tracking-[0.08em] text-lx-muted uppercase">
            Stakeholder
          </span>
          <span role="columnheader" className="text-[10px] font-medium tracking-[0.08em] text-lx-muted uppercase">
            Requirements identified · status · evidence
          </span>
        </div>
      </div>
      <div role="rowgroup">
        {ROLE_ORDER.map((role) => {
          const reqs = requirements.filter((r) => r.role === role);
          const shown = reqs.filter((r) => statusFilter === "all" || effective(r, view).status === statusFilter);
          const info = roles[role];
          const counts = reqs.reduce(
            (acc, r) => ({ ...acc, [effective(r, view).status]: acc[effective(r, view).status] + 1 }),
            { addressed: 0, partial: 0, gap: 0 } as Record<RequirementStatus, number>,
          );
          return (
            <div
              role="row"
              key={role}
              data-role={role}
              className="grid gap-3 border-b border-lx-line px-4 py-4 last:border-0 md:grid-cols-[190px_1fr] md:gap-0"
            >
              <div role="rowheader" className="flex items-start gap-3 md:pr-4">
                <RoleTile role={role} />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-lx-ink">{info.label}</p>
                  <p className="text-[11.5px] leading-snug text-lx-muted">{info.person}</p>
                  <div className="mt-1.5 text-[10px] text-lx-muted tabular-nums">
                    <CoverageBar counts={counts} />
                    <span className="sr-only">
                      {counts.addressed} addressed, {counts.partial} partial, {counts.gap} gaps
                    </span>
                  </div>
                </div>
              </div>
              <div role="cell" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {shown.length === 0 && (
                  <p className="text-[12px] text-lx-muted sm:col-span-2 xl:col-span-3">No requirements with this status.</p>
                )}
                {shown.map((r) => {
                  const e = effective(r, view);
                  const changed = view === "revised" && r.afterRevision && r.afterRevision.status !== r.status;
                  return (
                    <article
                      key={r.id}
                      data-testid={`req-${r.id}`}
                      data-status={e.status}
                      className={cn(
                        "flex flex-col rounded-lg border p-3 transition-colors",
                        e.status === "gap" ? "border-dashed border-[#F3B7AE] bg-[#FFF8F6]" : "border-lx-line bg-white",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusPill status={e.status} />
                        {changed && <span className="text-[10px] text-[#1F6B3A]">was {STATUS_META[r.status].label.toLowerCase()} · v{r.afterRevision!.version}</span>}
                      </div>
                      <h4 className="mt-2 text-[13.5px] leading-snug font-medium text-lx-ink">{r.text}</h4>
                      <p className="mt-1 text-[12px] leading-snug text-lx-muted">{e.note ?? r.rationale}</p>
                      <div className="mt-auto flex flex-wrap gap-1 pt-2.5">
                        {e.evidence.length > 0 ? (
                          e.evidence.map((id) => <SourceRef key={id} docId={docId} chunkId={id} />)
                        ) : (
                          <span className="inline-flex h-6 items-center rounded-md bg-lx-rose/60 px-1.5 text-[10.5px] text-[#B0241C]">
                            Not established in source
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CoverageBar({ counts }: { counts: Record<RequirementStatus, number> }) {
  const total = counts.addressed + counts.partial + counts.gap || 1;
  return (
    <span className="flex w-full items-center gap-2">
      <span aria-hidden className="flex h-1.5 w-20 overflow-hidden rounded-full bg-lx-line">
        <span className="bg-[#58A271]" style={{ width: `${(counts.addressed / total) * 100}%` }} />
        <span className="bg-[#E0A82E]" style={{ width: `${(counts.partial / total) * 100}%` }} />
        <span className="bg-[#E4685E]" style={{ width: `${(counts.gap / total) * 100}%` }} />
      </span>
      <span aria-hidden>
        {counts.addressed}/{total}
      </span>
    </span>
  );
}
