"use client";

import { BarChart3, Download, Eye, FileText, FolderOpen, History, Loader2, PencilLine, Play, Rocket, Sparkles } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { EmptyState, PageHeader, Pill, simButton } from "@/components/sim/ui";
import { FOLDERS } from "@/lib/sim/registry";
import { type FolderBrochure, useFolders, useSimHydrated, useSimStore, useZenoHosp } from "@/lib/sim/store";
import { ZH_FILENAME, ZH_FOLDER_ID, ZH_ROUTES } from "@/lib/sim/zenohosp/constants";
import { downloadBrochure } from "@/lib/brochure-export";
import { cn } from "@/lib/utils";
import { brochureHref, brochureMeta, editHref } from "../lib/brochure-meta";
import { brochureStatus, timeAgo, usePublishedVersions, versionState } from "../lib/status";
import { PublishDrawer } from "../publish/PublishDrawer";
import { StakeholderChip } from "../StakeholderChip";
import { NewVersionCard } from "./NewVersionCard";

const action = cn(simButton({ variant: "outline", size: "sm" }), "relative z-10");

/** /app/brochures/folder/[folderId] — the brochures generated from one source document, with versions. */
export function FolderView({ folderId }: { folderId: string }) {
  const hydrated = useSimHydrated();
  const folders = useFolders();
  const zh = useZenoHosp();
  const folder = FOLDERS.find((f) => f.id === folderId);
  const view = folders.find((f) => f.id === folderId);
  const [releaseId, setReleaseId] = React.useState<string | null>(null);

  if (!folder) {
    return (
      <div>
        <PageHeader eyebrow="Brochure folder" title="Folder not found" />
        <div className="rounded-xl border border-lx-line bg-white">
          <EmptyState
            icon={<FolderOpen aria-hidden />}
            title="This folder doesn’t exist"
            description="The link may be out of date. Your brochures are grouped by the document they were generated from."
            action={
              <Link href="/app/brochures" className="text-[13px] font-medium text-lx-accent-ink hover:underline">
                See all brochures
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const isZh = folder.id === ZH_FOLDER_ID;
  const count = view?.brochures.length ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Brochure folder"
        title={view?.name ?? folder.name}
        description={folder.description}
        meta={
          hydrated && (
            <>
              <Link href={`/app/documents/${folder.documentId}`} className="inline-flex items-center gap-1 hover:text-lx-ink">
                <FileText className="size-3.5" aria-hidden /> {isZh ? ZH_FILENAME : "Source document"}
              </Link>
              <span aria-hidden>·</span>
              <span>
                {count} brochure{count === 1 ? "" : "s"}
              </span>
              {view?.updatedAt && (
                <>
                  <span aria-hidden>·</span>
                  <span>Updated {timeAgo(view.updatedAt)}</span>
                </>
              )}
              {isZh && zh.generation && zh.generation.keywords.length > 0 && (
                <>
                  <span aria-hidden>·</span>
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Sparkles className="size-3.5 text-lx-accent-ink" aria-hidden /> Keywords
                    {zh.generation.keywords.map((k) => (
                      <Pill key={k}>{k}</Pill>
                    ))}
                  </span>
                </>
              )}
            </>
          )
        }
      />

      {!hydrated ? (
        <div className="flex h-40 items-center justify-center text-[13px] text-lx-muted">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Loading…
        </div>
      ) : count === 0 ? (
        <div className="rounded-xl border border-dashed border-[#c5c9d9] bg-white">
          <EmptyState
            icon={<Sparkles aria-hidden />}
            title={isZh ? `Generate brochures from ${ZH_FILENAME}` : "No brochures yet"}
            description={
              isZh
                ? "Run Furrow AI on the ZenoHosp brochure, pick the stakeholders and keywords, and LESS. writes one brochure per stakeholder into this folder."
                : "Brochures generated from this document will appear here."
            }
            action={
              isZh ? (
                <Link
                  href={ZH_ROUTES.furrow}
                  className={simButton({ variant: "primary" })}
                >
                  Open Furrow AI analysis
                </Link>
              ) : null
            }
          />
        </div>
      ) : (
        <>
        {view && <NewVersionCard view={view} />}
        <ul className="space-y-3" aria-label={`${view?.name ?? folder.name} brochures`}>
          {view!.brochures.map((b) => (
            <BrochureRow key={b.brochure.id} item={b} onPublish={() => setReleaseId(b.brochure.id)} />
          ))}
        </ul>
        </>
      )}

      {releaseId && <PublishDrawer brochureId={releaseId} open onOpenChange={(o) => !o && setReleaseId(null)} />}
    </div>
  );
}

function BrochureRow({ item, onPublish }: { item: FolderBrochure; onPublish: () => void }) {
  const id = item.brochure.id;
  const meta = brochureMeta(id);
  const draftAt = useSimStore((s) => s.drafts[id]?.updatedAt);
  const { published, publishedAt } = usePublishedVersions(id);
  const latest = item.latest;
  const status = brochureStatus(item.liveVersion, latest?.version ?? 0, item.hasDraft);
  const pages = latest?.pages.length ?? 0;
  const updated = [draftAt, ...item.versions.map((v) => publishedAt(v.version) ?? v.createdAt)].filter(Boolean).sort().at(-1);
  const href = brochureHref(id);

  return (
    <li className="group relative rounded-xl border border-lx-line bg-white p-4 transition-colors hover:border-[#c5c9d9] sm:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StakeholderChip roleId={meta?.zhRole?.id} label={meta?.zhRole?.label} />
            <Pill tone={status.tone}>{status.label}</Pill>
          </div>
          <h2 className="mt-2 text-[15px] font-semibold text-lx-ink">
            <Link href={href} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-lx-accent/40">
              {meta?.title ?? item.brochure.title}
            </Link>
          </h2>
          {meta?.zhRole && <p className="mt-0.5 text-[12.5px] text-lx-muted">{meta.zhRole.lens}</p>}
          <p className="mt-1.5 text-[12px] text-lx-muted">
            {pages} pages · updated {timeAgo(updated)}
          </p>
          <ol className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5" aria-label="Versions, newest first">
            <li aria-hidden className="mr-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">
              Versions
            </li>
            {item.hasDraft && (
              <li>
                <Link href={href} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#c5c9d9] bg-lx-cream/50 px-2 py-0.5 text-[11.5px] font-medium text-lx-ink hover:bg-lx-cream">
                  Unsaved edits
                </Link>
              </li>
            )}
            {[...item.versions].reverse().map((v) => {
              const st = versionState(v, item.liveVersion, published);
              return (
                <li key={v.version}>
                  <Link
                    href={`${href}?v=${v.version}`}
                    title={v.label}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset transition-colors",
                      st === "live"
                        ? "bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100"
                        : st === "superseded"
                          ? "bg-white text-lx-muted ring-lx-line hover:text-lx-ink"
                          : "bg-lx-canvas text-lx-ink ring-lx-line hover:bg-lx-cream/60",
                    )}
                  >
                    {st === "live" && <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden />}v{v.version}{" "}
                    {st === "live" ? "Live" : st === "superseded" ? "Superseded" : "Draft"}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="flex flex-wrap gap-2 md:justify-end">
          <Link href={`${href}?present=1`} className={action}>
            <Play aria-hidden /> Present
          </Link>
          <Link href={href} className={action}>
            <Eye aria-hidden /> Preview
          </Link>
          <Link href={editHref(id)} className={action}>
            <PencilLine aria-hidden /> Edit
          </Link>
          <button
            type="button"
            disabled={!latest}
            title={latest ? `Download v${latest.version} as an HTML file (print it to save a PDF)` : "No saved version to download yet"}
            onClick={() =>
              latest &&
              downloadBrochure({
                title: meta?.title ?? item.brochure.title,
                version: latest.version,
                theme: item.brochure.theme,
                pages: latest.pages,
                audience: meta?.zhRole?.label,
              })
            }
            className={cn(action, "disabled:pointer-events-none disabled:opacity-50")}
          >
            <Download aria-hidden /> Download
          </button>
          <button type="button" onClick={onPublish} className={cn(simButton({ variant: "primary", size: "sm" }), "relative z-10")}>
            <Rocket aria-hidden /> Publish
          </button>
          {meta?.isNorthwind && (
            <>
              <Link href={`${href}/versions`} className={action}>
                <History aria-hidden /> Versions
              </Link>
              <Link href={`${href}/analytics`} className={action}>
                <BarChart3 aria-hidden /> Analytics
              </Link>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
