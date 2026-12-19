import { Construction } from "lucide-react";
import * as React from "react";
import { PageHeader } from "./PageHeader";

/** Placeholder for a route whose screen is being built. Keeps the shell navigable. */
export function ComingNext({ title, description, eyebrow, children }: { title: string; description: string; eyebrow?: string; children?: React.ReactNode }) {
  return (
    <div>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <div className="rounded-xl border border-dashed border-lx-line bg-white/70 px-6 py-14 text-center">
        <div className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-lx-cream text-lx-accent-ink">
          <Construction className="size-5" aria-hidden />
        </div>
        <p className="text-sm font-semibold text-lx-ink">Coming next</p>
        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-lx-muted">This screen is part of the simulation and is being built now.</p>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </div>
  );
}
