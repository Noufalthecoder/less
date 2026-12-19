"use client";

import { ArrowUpRight, BarChart3, History, PencilLine, Rocket } from "lucide-react";
import Link from "next/link";
import { PageHeader, Pill, Section } from "@/components/sim/ui";
import { BROCHURE_ID, PROPOSAL_SHORT_TITLE, SIM_BROCHURE, SOURCE_DOCUMENT, fmtDateTime } from "@/lib/sim/seed";
import { useBrochureVersions, useLiveVersion, usePublishSettings, useSimHydrated, useStudioPages } from "@/lib/sim/store";

const linkCls =
  "inline-flex h-8 items-center gap-1.5 rounded-md border border-lx-line bg-white px-3 text-[13px] font-medium text-lx-ink hover:bg-lx-canvas [&_svg]:size-3.5";

/** /app/brochures — the brochures in this workspace (one for the Northwind use case). */
export function BrochuresList() {
  useSimHydrated();
  const versions = useBrochureVersions(BROCHURE_ID);
  const live = useLiveVersion(BROCHURE_ID);
  const { isDraft, pages } = useStudioPages(BROCHURE_ID);
  const settings = usePublishSettings(BROCHURE_ID);
  const base = `/app/brochures/${BROCHURE_ID}`;

  return (
    <div>
      <PageHeader eyebrow="Brochures" title="Brochures" description="Interactive brochures generated from your source documents. One live link per brochure, with role-specific entry paths." />
      <Section flush>
        <article className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
          <div
            aria-hidden
            className="grid h-24 w-full shrink-0 place-items-center rounded-lg border border-lx-line bg-lx-canvas md:w-36"
            style={{ backgroundImage: `linear-gradient(135deg, ${SIM_BROCHURE.theme.primary}14, transparent 60%)` }}
          >
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">{pages.length} pages</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-lx-ink">{PROPOSAL_SHORT_TITLE}</h2>
              {live && <Pill tone="success">Live · v{live.version}</Pill>}
              {isDraft && <Pill>Draft in progress</Pill>}
            </div>
            <p className="mt-0.5 truncate text-[13px] text-lx-muted">
              From {SOURCE_DOCUMENT.filename} · {versions.length} versions
              {live?.publishedAt ? ` · published ${fmtDateTime(live.publishedAt)}` : ""}
            </p>
            <p className="mt-1 font-mono text-[12px] text-lx-ink/80">{settings.sharePath}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`${base}/studio`} className={linkCls}>
              <PencilLine aria-hidden /> Studio
            </Link>
            <Link href={`${base}/publish`} className={linkCls}>
              <Rocket aria-hidden /> Publish
            </Link>
            <Link href={`${base}/versions`} className={linkCls}>
              <History aria-hidden /> Versions
            </Link>
            <Link href={`${base}/analytics`} className={linkCls}>
              <BarChart3 aria-hidden /> Analytics
            </Link>
            <a href={settings.sharePath} target="_blank" rel="noopener" className={linkCls}>
              Reader <ArrowUpRight aria-hidden />
            </a>
          </div>
        </article>
      </Section>
    </div>
  );
}
