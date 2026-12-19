"use client";

import { ArrowRight, Check, FilePlus2, FileSearch, RefreshCw, Sparkles, Workflow } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Pill, simButton } from "@/components/sim/ui";
import { fmtDate } from "@/lib/sim/constants";
import type { FolderView } from "@/lib/sim/store";
import { useZenoHosp } from "@/lib/sim/store";
import { ZH_DOC_ID } from "@/lib/sim/zenohosp/constants";
import { ZH_UPDATE } from "@/lib/sim/zenohosp/updates";
import { cn } from "@/lib/utils";

const WORKFLOW = [
  { icon: RefreshCw, title: "Fetch updates", body: `Pull the ${ZH_UPDATE.source.toLowerCase()} and compare them with the source PDF.` },
  { icon: FileSearch, title: "Review what’s new", body: "New and updated sections are marked New in the document outline." },
  { icon: Sparkles, title: "Generate", body: "Same flow as v1: pick stakeholders and keywords, the swarm writes." },
  { icon: FilePlus2, title: "Saved as v2", body: "Each brochure gets a v2 draft with a “What’s new” page. v1 is kept." },
];

/** Folder-level "Create new version" card: fetch updates → review → generate → v2. */
export function NewVersionCard({ view }: { view: FolderView }) {
  const { update } = useZenoHosp();
  const [explore, setExplore] = React.useState(false);
  const panelId = React.useId();

  const latest = Math.max(0, ...view.brochures.map((b) => b.latest?.version ?? 0));
  const live = Math.max(0, ...view.brochures.map((b) => b.liveVersion));
  const pending = !!update && !update.appliedAt;
  const applied = !!update?.appliedAt;

  return (
    <section aria-label="Create new version" className="mb-5 rounded-xl border border-lx-line bg-white p-4 sm:p-5" data-testid="new-version-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-lx-ink">{view.name} brochures</h2>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {live > 0 ? <Pill tone="success">Published · v{live}</Pill> : <Pill>Draft · v{latest}</Pill>}
            {live > 0 && latest > live && <Pill>Draft · v{latest}</Pill>}
          </div>
        </div>
        {view.updatedAt && <span className="text-[12px] text-lx-muted">Last updated: {fmtDate(view.updatedAt)}</span>}
      </div>

      <div className="mt-4 border-t border-lx-line pt-4">
        <div className="flex items-start gap-3">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", applied ? "bg-emerald-50 text-emerald-700" : "bg-lx-cream text-lx-accent-ink")}>
            {applied ? <Check className="size-4" aria-hidden /> : <FilePlus2 className="size-4" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-lx-ink">{applied ? `v${latest} created` : pending ? "Updates fetched" : "Create new version"}</p>
            <p className="mt-0.5 text-[12.5px] text-lx-muted">
              {applied
                ? `Built from the ${ZH_UPDATE.label}. Preview each brochure’s v${latest}, then release.`
                : pending
                  ? "Review the New sections in the document, then generate v2."
                  : "Update the brochures with new product capabilities."}
            </p>
          </div>
          {!applied && <span className="rounded-full bg-[#FDE6DA] px-2 py-0.5 text-[11px] font-semibold text-lx-accent-ink">New</span>}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {applied ? (
            <Link href={`/app/documents/${ZH_DOC_ID}?updates=1`} className={cn(simButton({ variant: "outline" }), "w-full justify-center")}>
              <FileSearch aria-hidden /> Review changes
            </Link>
          ) : (
            <Link
              href={pending ? `/app/documents/${ZH_DOC_ID}?updates=1` : "/app/brochures/updates"}
              className={cn(simButton({ variant: "primary" }), "w-full justify-center")}
              data-testid="create-new-version"
            >
              {pending ? "Review changes" : "Create new version"} <ArrowRight aria-hidden />
            </Link>
          )}
          <button
            type="button"
            aria-expanded={explore}
            aria-controls={panelId}
            onClick={() => setExplore((e) => !e)}
            className={cn(simButton({ variant: "outline" }), "w-full justify-center", explore && "bg-lx-cream/60")}
          >
            <Workflow aria-hidden /> Explore workflow
          </button>
        </div>

        {explore && (
          <ol id={panelId} className="mt-4 grid gap-2 sm:grid-cols-4" aria-label="New version workflow">
            {WORKFLOW.map((s, i) => {
              const done = applied ? true : pending ? i < 2 : false;
              return (
                <li key={s.title} className={cn("rounded-lg border p-3", done ? "border-emerald-200 bg-emerald-50/50" : "border-lx-line bg-lx-canvas")}>
                  <div className="flex items-center gap-2">
                    <span className={cn("grid size-6 place-items-center rounded-md text-[11px] font-semibold", done ? "bg-emerald-600 text-white" : "bg-white text-lx-ink ring-1 ring-lx-line")}>
                      {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                    </span>
                    <s.icon className="size-3.5 text-lx-muted" aria-hidden />
                  </div>
                  <p className="mt-2 text-[13px] font-semibold text-lx-ink">{s.title}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-lx-muted">{s.body}</p>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
