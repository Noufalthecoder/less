"use client";

import { ArrowRight, Check, FilePlus2, Route } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { simButton } from "@/components/sim/ui";
import { type FolderView, useFolderUpdate } from "@/lib/sim/store";
import { updateFor, updatesHref } from "@/lib/sim/updates";
import { ZH_FOLDER_ID } from "@/lib/sim/zenohosp/constants";
import { cn } from "@/lib/utils";

/**
 * "Create new version" (fetch new data → overview with New markers → generate) and "Explore journey"
 * (open an existing version; a v1 / v2 … dropdown when there are several) as two separate actions.
 */
export function VersionActions({ folder }: { folder: FolderView }) {
  const router = useRouter();
  const { fetched, applied } = useFolderUpdate(folder.id);
  const config = updateFor(folder.id);
  const latest = Math.max(0, ...folder.brochures.map((b) => b.latest?.version ?? 0));
  const what = folder.id === ZH_FOLDER_ID ? "brochures" : "proposal";

  // Explore: open an existing version of the folder's (first) brochure; a dropdown when there are several.
  const first = folder.brochures[0];
  const versions = first?.versions.map((v) => v.version) ?? [];
  const versionHref = (n: number) => `/app/brochures/${first!.brochure.id}?v=${n}`;

  const title = applied ? `v${latest} created` : fetched ? "New data fetched" : "Create new version";
  const body = applied
    ? `Built from the ${config?.label ?? "product update"}. Preview v${latest}, then release it.`
    : fetched
      ? `Review the sections marked New in the document, then generate v${latest + 1}.`
      : `Update the ${what} with new product capabilities.`;

  return (
    <div data-testid="version-actions">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", applied ? "bg-emerald-50 text-emerald-700" : "bg-lx-cream text-lx-accent-ink")}>
          {applied ? <Check className="size-4" aria-hidden /> : <FilePlus2 className="size-4" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-lx-ink">{title}</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-lx-muted">{body}</p>
        </div>
        {!applied && <span className="rounded-full bg-[#E7E9F0] px-2 py-0.5 text-[11px] font-semibold text-lx-accent-ink">New</span>}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {config &&
          (fetched ? (
            <Link href={config.returnHref} className={cn(simButton({ variant: applied ? "outline" : "primary" }), "w-full justify-center")}>
              {applied ? "Review changes" : "Review new data"} <ArrowRight aria-hidden />
            </Link>
          ) : (
            <Link href={updatesHref(folder.id)} className={cn(simButton({ variant: "primary" }), "w-full justify-center")} data-testid="create-new-version">
              <FilePlus2 aria-hidden /> Create new version
            </Link>
          ))}
        {versions.length > 1 ? (
          <label className={cn(simButton({ variant: "outline" }), "relative w-full justify-center", !config && "sm:col-span-2")} data-testid="explore-journey">
            <Route aria-hidden /> Explore journey
            <select
              aria-label="Explore a version"
              value=""
              onChange={(e) => e.target.value && router.push(versionHref(Number(e.target.value)))}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              <option value="" disabled>
                Pick a version
              </option>
              {versions.map((n) => (
                <option key={n} value={n}>
                  v{n}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <Link
            href={first ? versionHref(versions[0] ?? 1) : `/app/documents/${folder.documentId}`}
            className={cn(simButton({ variant: "outline" }), "w-full justify-center", !config && "sm:col-span-2")}
            data-testid="explore-journey"
          >
            <Route aria-hidden /> Explore journey
          </Link>
        )}
      </div>
    </div>
  );
}
