"use client";

import { Pill } from "@/components/sim/ui";
import { fmtDate } from "@/lib/sim/constants";
import type { FolderView } from "@/lib/sim/store";

import { VersionActions } from "./VersionActions";

/** Folder-level card: status, last update, then "Create new version" and "Explore journey". */
export function NewVersionCard({ view }: { view: FolderView }) {
  const latest = Math.max(0, ...view.brochures.map((b) => b.latest?.version ?? 0));
  const live = Math.max(0, ...view.brochures.map((b) => b.liveVersion));

  return (
    <section aria-label="Create new version" className="mb-5 rounded-xl border border-lx-line bg-white p-4 sm:p-5" data-testid="new-version-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-lx-ink">{view.name}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {live > 0 ? <Pill tone="success">Published · v{live}</Pill> : <Pill>Draft · v{latest}</Pill>}
            {live > 0 && latest > live && <Pill>Draft · v{latest}</Pill>}
          </div>
        </div>
        {view.updatedAt && <span className="text-[12px] text-lx-muted">Last updated: {fmtDate(view.updatedAt)}</span>}
      </div>

      <div className="mt-4 border-t border-lx-line pt-4">
        <VersionActions folder={view} />
      </div>
    </section>
  );
}
