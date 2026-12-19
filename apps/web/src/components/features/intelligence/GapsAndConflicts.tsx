"use client";

import { CheckCircle2, GitCompareArrows, Info, Users } from "lucide-react";

import type { Conflict, Gap, Requirement, StakeholderRoleId } from "@/lib/sim/types";
import { SeverityPill } from "@/components/sim/ui/Pills";
import { RoleChip } from "@/components/sim/ui/RoleChip";
import { cn } from "@/lib/utils";

import { CHUNKS_BY_ID } from "./data";
import type { MatrixView } from "./RequirementMatrix";
import { Mono } from "./SourceSheet";
import { SourceRef } from "./SourceRef";

function RoleList({ roles }: { roles: StakeholderRoleId[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {roles.map((r) => (
        <RoleChip key={r} role={r} size="xs" />
      ))}
    </span>
  );
}

/** Gap & conflict detection (§5.4). A gap means the source does not establish something — not that it is false. */
export function GapsPanel({
  docId,
  gaps,
  requirementsById,
  view,
}: {
  docId: string;
  gaps: Gap[];
  requirementsById: Record<string, Requirement>;
  view: MatrixView;
}) {
  const closed = (v?: number) => view === "revised" && v != null;
  const openGaps = gaps.filter((g) => !closed(g.closedInVersion));

  return (
      <section aria-labelledby="gaps-h" className="rounded-xl border border-lx-line bg-white">
        <header className="flex items-center justify-between gap-2 border-b border-lx-line px-4 py-3">
          <h3 id="gaps-h" className="text-[14px] font-semibold text-lx-ink">
            Gaps <span className="text-[11px] font-normal text-lx-muted">{openGaps.length} open</span>
          </h3>
          <Mono>Requirement not established</Mono>
        </header>
        <p className="flex gap-2 border-b border-lx-line bg-lx-canvas/60 px-4 py-2.5 text-[12px] leading-snug text-lx-muted">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            A gap means <strong className="font-medium text-lx-ink">the document does not establish</strong> the required information. It does not mean a
            claim is false.
          </span>
        </p>
        <ul className="divide-y divide-lx-line">
          {gaps.map((g) => {
            const req = requirementsById[g.requirementId];
            const isClosed = closed(g.closedInVersion);
            return (
              <li key={g.id} className={cn("px-4 py-3.5", isClosed && "bg-[#F6FBF7]")}>
                <div className="flex flex-wrap items-center gap-2">
                  {isClosed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F6B3A]">
                      <CheckCircle2 className="size-3.5" aria-hidden /> Closed in v{g.closedInVersion}
                    </span>
                  ) : (
                    <SeverityPill severity={g.severity} />
                  )}
                  {req && <RoleList roles={[req.role]} />}
                </div>
                <h4 className={cn("mt-2 text-[13.5px] font-medium text-lx-ink", isClosed && "text-lx-ink/70")}>{g.title}</h4>
                <p className="mt-1 text-[12.5px] leading-snug text-lx-muted">{g.description}</p>
                <p className="mt-2 text-[12.5px] leading-snug text-lx-ink/85">
                  <span className="text-[10px] tracking-[0.08em] text-lx-accent-ink uppercase">Recommend · </span>
                  {g.recommendation}
                </p>
                {isClosed && req?.afterRevision && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11.5px] text-lx-muted">Now established by</span>
                    {req.afterRevision.evidence.map((id) => (
                      <SourceRef key={id} docId={docId} chunkId={id} />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
  );
}

/** Source conflicts (two passages disagree) and stakeholder conflicts (two roles want different things). */
export function ConflictsPanel({ docId, conflicts, view }: { docId: string; conflicts: Conflict[]; view: MatrixView }) {
  const closed = (v?: number) => view === "revised" && v != null;
  const openConflicts = conflicts.filter((c) => !closed(c.closedInVersion));
  return (
      <section aria-labelledby="conf-h" className="rounded-xl border border-lx-line bg-white">
        <header className="flex items-center justify-between gap-2 border-b border-lx-line px-4 py-3">
          <h3 id="conf-h" className="text-[14px] font-semibold text-lx-ink">
            Conflicts <span className="text-[11px] font-normal text-lx-muted">{openConflicts.length} open</span>
          </h3>
          <Mono>Statements or needs that disagree</Mono>
        </header>
        <ul className="divide-y divide-lx-line">
          {conflicts.map((c) => {
            const isClosed = closed(c.closedInVersion);
            return (
              <li key={c.id} className={cn("px-4 py-3.5", isClosed && "bg-[#F6FBF7]")}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-lx-canvas px-2 py-0.5 text-[10.5px] font-medium text-lx-ink/75">
                    {c.kind === "source" ? <GitCompareArrows className="size-3" aria-hidden /> : <Users className="size-3" aria-hidden />}
                    {c.kind === "source" ? "Source conflict" : "Stakeholder conflict"}
                  </span>
                  {isClosed && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F6B3A]">
                      <CheckCircle2 className="size-3.5" aria-hidden /> Resolved in v{c.closedInVersion}
                    </span>
                  )}
                </div>
                <h4 className={cn("mt-2 text-[13.5px] font-medium text-lx-ink", isClosed && "text-lx-ink/70")}>{c.title}</h4>
                <p className="mt-1 text-[12.5px] leading-snug text-lx-muted">{c.description}</p>
                {c.kind === "source" ? (
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {c.chunkIds.map((id, i) => {
                      const ch = CHUNKS_BY_ID[id];
                      if (!ch) return null;
                      return (
                        <figure key={id} className="rounded-lg border border-lx-line bg-lx-canvas/50 p-2.5">
                          <figcaption className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-lx-muted">{i === 0 ? "A" : "B"}</span>
                            <SourceRef docId={docId} chunkId={id} />
                          </figcaption>
                          <blockquote className="mt-1.5 line-clamp-3 text-[12px] leading-snug text-lx-ink/80">“{ch.text}”</blockquote>
                        </figure>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <RoleList roles={c.roles} />
                    <span className="text-lx-line" aria-hidden>
                      |
                    </span>
                    {c.chunkIds.map((id) => (
                      <SourceRef key={id} docId={docId} chunkId={id} />
                    ))}
                  </div>
                )}
                {c.resolution && isClosed && <p className="mt-2 text-[12px] text-[#1F6B3A]">{c.resolution}</p>}
              </li>
            );
          })}
        </ul>
      </section>
  );
}
