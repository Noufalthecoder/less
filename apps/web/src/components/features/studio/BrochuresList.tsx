"use client";

import { ArrowRight, FileText, Folder, Loader2, PanelTop, Sparkles } from "lucide-react";
import Link from "next/link";
import { CoverArt } from "@/components/art/CoverArt";
import { PageHeader, Pill, simButton } from "@/components/sim/ui";
import { fmtDate } from "@/lib/sim/constants";
import { FOLDERS } from "@/lib/sim/registry";
import { SOURCE_DOCUMENT } from "@/lib/sim/seed";
import { type FolderView, useFolders, useSimHydrated } from "@/lib/sim/store";
import { ZH_FILENAME, ZH_FOLDER_ID, ZH_ROUTES } from "@/lib/sim/zenohosp/constants";
import { cn } from "@/lib/utils";
import { VersionActions } from "./folders/VersionActions";
import { brochureMeta, folderHref } from "./lib/brochure-meta";
import { StakeholderChip } from "./StakeholderChip";

const sourceName = (folderId: string) => (folderId === ZH_FOLDER_ID ? ZH_FILENAME : SOURCE_DOCUMENT.filename);

/** /app/brochures — one folder per source document; each holds its stakeholder brochures. */
export function BrochuresList() {
  const hydrated = useSimHydrated();
  const folders = useFolders();
  const zhVisible = folders.some((f) => f.id === ZH_FOLDER_ID);
  const zhFolder = FOLDERS.find((f) => f.id === ZH_FOLDER_ID)!;

  return (
    <div>
      <PageHeader
        eyebrow="Brochures"
        title="Brochures"
        description="Interactive brochures, grouped by the document they were generated from. Open a folder to preview, edit and publish each version."
      />
      {!hydrated ? (
        <div className="flex h-40 items-center justify-center text-[13px] text-lx-muted">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Loading…
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {folders.map((f) => (
            <FolderCard key={f.id} folder={f} />
          ))}
          {!zhVisible && (
            <li className="flex flex-col rounded-xl border border-dashed border-[#c5c9d9] bg-white/70 p-5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-lg bg-lx-cream text-lx-accent-ink">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-lx-ink">{zhFolder.name}</p>
                  <p className="text-[12px] text-lx-muted">No brochures yet</p>
                </div>
              </div>
              <p className="mt-3 flex-1 text-[13px] leading-5 text-lx-muted">
                Generate one brochure per stakeholder from <span className="text-lx-ink">{ZH_FILENAME}</span>.
              </p>
              <Link
                href={ZH_ROUTES.furrow}
                className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-lx-accent-ink hover:underline"
              >
                Open Furrow AI analysis <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/** One client folder: status, last update, then "Create new version" and "Explore journey". */
function FolderCard({ folder }: { folder: FolderView }) {
  const latest = Math.max(0, ...folder.brochures.map((b) => b.latest?.version ?? 0));
  const live = Math.max(0, ...folder.brochures.map((b) => b.liveVersion));

  return (
    <li className="group relative flex flex-col overflow-hidden rounded-xl border border-lx-line bg-white transition-[border-color,box-shadow] duration-300 hover:border-[#c5c9d9] hover:shadow-[0_18px_40px_-24px_rgba(13,27,46,0.45)]" data-testid="folder-card">
      <div className="relative h-28 overflow-hidden">
        <CoverArt seed={folder.id} className="transition-transform duration-500 group-hover:scale-[1.04]" />
      </div>
      <div className="flex flex-1 flex-col p-5">
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-lx-butter/50 text-[#7A4A06]">
          <Folder className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-lx-ink">{folder.name}</h2>
          <Link
            href={`/app/documents/${folder.documentId}`}
            className="inline-flex max-w-full items-center gap-1 text-[12px] text-lx-muted hover:text-lx-ink"
          >
            <FileText className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{sourceName(folder.id)}</span>
          </Link>
        </div>
        <Link href={folderHref(folder.id)} aria-label={`View ${folder.name}`} className={cn(simButton({ variant: "outline", size: "sm" }), "shrink-0")}>
          <PanelTop aria-hidden /> View
        </Link>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {live > 0 ? <Pill tone="success">Published · v{live}</Pill> : <Pill>Draft · v{latest}</Pill>}
          {live > 0 && latest > live && <Pill>Draft · v{latest}</Pill>}
        </div>
        {folder.updatedAt && <span className="text-[12px] text-lx-muted">Last updated: {fmtDate(folder.updatedAt)}</span>}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {folder.brochures.map((b) => {
          const m = brochureMeta(b.brochure.id);
          return <StakeholderChip key={b.brochure.id} roleId={m?.zhRole?.id} label={m?.zhRole?.label} size="xs" />;
        })}
      </div>

      <div className="mt-4 flex-1 border-t border-lx-line pt-4">
        <VersionActions folder={folder} />
      </div>
      </div>
    </li>
  );
}
