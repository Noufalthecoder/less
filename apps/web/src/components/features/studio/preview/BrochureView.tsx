"use client";

import { ArrowUpRight, FileText, Loader2, PencilLine, Play, Rocket } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useReduceMotion } from "@/components/home/motion";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { BrochureRenderer } from "@/components/brochure/BrochureRenderer";
import { Presenter } from "@/components/brochure/present/Presenter";
import { SlideshowPreview } from "@/components/brochure/present/SlideshowPreview";
import { motionFor, stageMotion } from "@/components/motion/presets";
import { EmptyState, PageHeader, Pill, SimButton, simButton } from "@/components/sim/ui";
import { FOLDERS } from "@/lib/sim/registry";
import { useBrochureVersions, usePublishSettings, useSimHydrated, useSimStore, useStudioPages } from "@/lib/sim/store";
import { ZH_ROLES, ZH_ROUTES } from "@/lib/sim/zenohosp/constants";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { brochureMeta, folderHref } from "../lib/brochure-meta";
import { brochureStatus, timeAgo, usePublishedVersions, VERSION_STATE_LABEL, versionState } from "../lib/status";
import { ReleaseDialog } from "../ReleaseDialog";
import { StakeholderChip } from "../StakeholderChip";
import { StudioWorkspace } from "../StudioWorkspace";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * /app/brochures/[brochureId] — read-only preview of a brochure; `?mode=edit&page=<id>` switches
 * in place to the Studio (outline, canvas, Chat edit / Properties / Evidence). `?v=<n>` previews a
 * specific version. "Release & publish" is available in both modes.
 */
export function BrochureView({ brochureId }: { brochureId: string }) {
  const hydrated = useSimHydrated();
  const meta = brochureMeta(brochureId);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const reduced = useReduceMotion();
  const mode = params.get("mode") === "edit" ? "edit" : "preview";
  const pageParam = params.get("page");
  const [releaseOpen, setReleaseOpen] = React.useState(false);

  if (!meta) {
    return (
      <EmptyState
        icon={<FileText aria-hidden />}
        title="Brochure not found"
        description="It may have been removed, or the link is incomplete."
        action={
          <Link href="/app/brochures" className="text-[13px] font-medium text-lx-accent-ink hover:underline">
            Back to brochures
          </Link>
        }
      />
    );
  }

  const toEdit = (pageId?: string | null) => router.push(`${pathname}?mode=edit${pageId ? `&page=${encodeURIComponent(pageId)}` : ""}`);
  const toPreview = () => router.push(pathname);

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {mode === "edit" ? (
          <motion.div
            key="edit"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2, ease }}
          >
            {hydrated ? (
              <StudioWorkspace
                brochureId={brochureId}
                variant="chat"
                initialPageId={pageParam}
                onExit={toPreview}
                onRelease={() => setReleaseOpen(true)}
                onPageChange={(id) => router.replace(`${pathname}?mode=edit&page=${encodeURIComponent(id)}`, { scroll: false })}
              />
            ) : (
              <Loading />
            )}
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2, ease }}
          >
            {hydrated ? <Preview brochureId={brochureId} onEdit={toEdit} onRelease={() => setReleaseOpen(true)} /> : <Loading />}
          </motion.div>
        )}
      </AnimatePresence>
      <ReleaseDialog brochureId={brochureId} open={releaseOpen} onOpenChange={setReleaseOpen} />
    </>
  );
}

function Loading() {
  return (
    <div className="flex h-64 items-center justify-center text-[13px] text-lx-muted">
      <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Loading brochure…
    </div>
  );
}

function Preview({ brochureId, onEdit, onRelease }: { brochureId: string; onEdit: (pageId?: string) => void; onRelease: () => void }) {
  const meta = brochureMeta(brochureId)!;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const versions = useBrochureVersions(brochureId);
  const settings = usePublishSettings(brochureId);
  const { pages: studioPages, isDraft } = useStudioPages(brochureId);
  const { published, publishedAt } = usePublishedVersions(brochureId);
  const live = settings.liveVersion;
  const latest = versions[versions.length - 1];
  const status = brochureStatus(live, latest?.version ?? 0, isDraft);
  const folder = FOLDERS.find((f) => f.id === meta.folderId);

  const vParam = Number(params.get("v"));
  const picked = versions.find((v) => v.version === vParam);
  const view: "draft" | number = picked ? picked.version : isDraft ? "draft" : (latest?.version ?? 0);
  const viewVersion = view === "draft" ? undefined : versions.find((v) => v.version === view);
  const pages: Page[] = [...(view === "draft" ? studioPages : (viewVersion?.pages ?? []))].sort((a, b) => a.order - b.order);
  const isLatestView = view === "draft" || (!isDraft && view === latest?.version);

  const [active, setActive] = React.useState<string | null>(pages[0]?.id ?? null);
  const pageIds = pages.map((p) => p.id).join(",");
  React.useEffect(() => {
    const els = pageIds
      .split(",")
      .map((id) => document.getElementById(`pg-${id}`))
      .filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.slice(3));
      },
      { rootMargin: "-80px 0px -55% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [pageIds]);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(`pg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const setView = (v: string) => router.replace(v === "draft" ? pathname : `${pathname}?v=${v}`, { scroll: false });

  // Present mode (?present=1): the brochure as a full-screen slideshow. Straight after generation
  // (&from=generate) it plays on its own, offers the next stakeholder's brochure, and closes to the folder.
  const presenting = params.get("present") === "1";
  const fromGenerate = params.get("from") === "generate";
  const generated = useSimStore((s) => s.zenohosp.generation?.roles);
  const roleIdx = ZH_ROLES.findIndex((r) => r.id === meta.zhRole?.id);
  const nextRole = roleIdx >= 0 ? ZH_ROLES.slice(roleIdx + 1).find((r) => generated?.includes(r.id)) : undefined;
  const present = (slide = 0) => {
    const q = new URLSearchParams(params.toString());
    q.set("present", "1");
    if (slide > 0) q.set("slide", String(slide + 1));
    else q.delete("slide");
    router.push(`${pathname}?${q.toString()}`, { scroll: false });
  };
  const closePresenter = () => {
    if (fromGenerate && folder) return router.replace(folderHref(folder.id));
    const q = new URLSearchParams(params.toString());
    q.delete("present");
    q.delete("from");
    q.delete("slide");
    const rest = q.toString();
    router.replace(rest ? `${pathname}?${rest}` : pathname, { scroll: false });
  };
  const stateOf = (n: number) => VERSION_STATE_LABEL[versionState(versions.find((v) => v.version === n)!, live, published)];

  return (
    <div>
      {/* ------------------------------------------------------------ header */}
      <PageHeader
        eyebrow={
          folder ? (
            <Link href={folderHref(folder.id)} className="hover:underline">
              {folder.name} · Brochure
            </Link>
          ) : (
            "Brochure"
          )
        }
        title={meta.title}
        meta={
          <>
            <StakeholderChip roleId={meta.zhRole?.id} label={meta.zhRole?.label} />
            <Pill tone={status.tone}>{status.label}</Pill>
            <span>{pages.length} pages</span>
            <span aria-hidden>·</span>
            <Link href={meta.sourceHref} className="inline-flex items-center gap-1 hover:text-lx-ink">
              <FileText className="size-3.5" aria-hidden /> {meta.sourceFilename}
            </Link>
          </>
        }
        actions={
          <>
            <label className="sr-only" htmlFor="pv-version">
              Version
            </label>
            <select
              id="pv-version"
              value={String(view)}
              onChange={(e) => setView(e.target.value)}
              className={cn(simButton({ variant: "outline" }), "pr-2 text-[13px]")}
            >
              {isDraft && <option value="draft">Draft · unpublished edits</option>}
              {[...versions].reverse().map((v) => (
                <option key={v.version} value={v.version}>
                  v{v.version} · {stateOf(v.version)}
                </option>
              ))}
            </select>
            <SimButton variant="primary" onClick={() => present()} disabled={pages.length === 0}>
              <Play aria-hidden /> Present
            </SimButton>
            <SimButton variant="outline" onClick={() => onEdit()}>
              <PencilLine aria-hidden /> Edit
            </SimButton>
            <SimButton variant="accent" onClick={onRelease}>
              <Rocket aria-hidden /> Release &amp; publish
            </SimButton>
            {live > 0 && (
              <SimButton variant="ghost" asChild>
                <a href={settings.sharePath} target="_blank" rel="noopener">
                  Reader <ArrowUpRight aria-hidden />
                </a>
              </SimButton>
            )}
          </>
        }
      />
      {!isLatestView && viewVersion && (
        <p className="-mt-2 mb-6 rounded-lg border border-lx-line bg-white px-3.5 py-2 text-[12.5px] text-lx-muted">
          Viewing <strong className="font-medium text-lx-ink">v{viewVersion.version}</strong> ({stateOf(viewVersion.version).toLowerCase()}
          {publishedAt(viewVersion.version) ? `, published ${timeAgo(publishedAt(viewVersion.version))}` : ""}). Editing starts from the{" "}
          {isDraft ? "current draft" : `latest version, v${latest?.version}`}.{" "}
          <button type="button" onClick={() => setView("draft")} className="font-medium text-lx-accent-ink hover:underline">
            View latest
          </button>
        </p>
      )}

      {/* ------------------------------------------------------------ page chips (small screens) */}
      <nav aria-label="Pages" className="sticky top-14 z-20 -mx-4 mb-4 border-b border-lx-line bg-lx-canvas/95 px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8 lg:hidden">
        <ol className="flex gap-1.5 overflow-x-auto pb-0.5">
          {pages.map((p, i) => (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                onClick={() => jump(p.id)}
                aria-current={active === p.id ? "true" : undefined}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[12px]",
                  active === p.id ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line bg-white text-lx-ink",
                )}
              >
                {i + 1}. {p.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {/* ------------------------------------------------------------ the brochure as a slideshow, playing inline */}
      {pages.length > 0 && !presenting && (
        <section aria-label="Slideshow" className="mb-8">
          <SlideshowPreview
            key={`${brochureId}:${view}`}
            title={meta.title}
            audience={meta.zhRole?.label}
            sourceLabel={meta.sourceFilename}
            pages={pages}
            backdrop={stageMotion({ brochureId, role: meta.zhRole?.id ?? "cfo" })}
            autoplay
            upNext={nextRole ? { label: `For the ${nextRole.label}`, href: ZH_ROUTES.brochure(nextRole.brochureId) } : null}
            onExpand={present}
          />
          <p className="mt-2.5 text-center text-[12px] text-lx-muted">
            Plays as a slideshow. Click it and use ← → to step through, or expand it to present full screen. Every page follows below.
          </p>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        {/* ------------------------------------------------------------ rail */}
        <nav aria-label="Pages" className="hidden lg:block">
          <ol className="sticky top-20 space-y-0.5">
            {pages.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => jump(p.id)}
                  aria-current={active === p.id ? "true" : undefined}
                  className={cn(
                    "relative flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors",
                    active === p.id ? "bg-white font-medium text-lx-ink ring-1 ring-inset ring-[#c6cada]" : "text-lx-ink/80 hover:bg-white/70",
                  )}
                >
                  {active === p.id && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-lx-accent-ink" aria-hidden />}
                  <span className="mt-px w-4 shrink-0 text-right font-mono text-[11px] tabular-nums text-lx-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1 leading-5">{p.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* ------------------------------------------------------------ pages */}
        <div className="min-w-0 space-y-5">
          {pages.map((p, i) => (
            <section
              key={p.id}
              id={`pg-${p.id}`}
              aria-label={`Page ${i + 1}: ${p.title}`}
              className="group scroll-mt-28 rounded-xl border border-lx-line bg-white px-5 py-6 shadow-[0_1px_2px_rgba(10,37,64,0.04)] sm:px-10 sm:py-9 lg:scroll-mt-20"
            >
              <div className="mb-5 flex items-center justify-between gap-3">
                <p className="min-w-0 truncate text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">
                  Page {i + 1} · {p.title}
                </p>
                <button
                  type="button"
                  onClick={() => onEdit(p.id)}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-transparent px-2 text-[12px] font-medium text-lx-muted transition-colors hover:border-lx-line hover:bg-lx-canvas hover:text-lx-ink focus-visible:border-lx-line focus-visible:text-lx-ink focus-visible:outline-none group-hover:border-lx-line group-hover:text-lx-ink"
                >
                  <PencilLine className="size-3.5" aria-hidden /> Edit this page
                </button>
              </div>
              <BrochureRenderer
                brochure={{ theme: meta.theme, title: meta.title }}
                page={p}
                mode="read"
                motion={motionFor({ brochureId, role: meta.zhRole?.id ?? "cfo", pageIndex: i })}
              />
            </section>
          ))}
          {pages.length === 0 && <EmptyState title="No pages" description="This version has no pages." />}
          <p className="pb-4 text-center text-[12px] text-lx-muted">
            {view === "draft" ? "Draft" : `v${view}`} · {pages.length} pages · every block cites {meta.sourceFilename}
          </p>
        </div>
      </div>

      {presenting && pages.length > 0 && (
        <Presenter
          key={`${brochureId}:${view}`}
          title={meta.title}
          audience={meta.zhRole?.label}
          sourceLabel={meta.sourceFilename}
          pages={pages}
          backdrop={stageMotion({ brochureId, role: meta.zhRole?.id ?? "cfo" })}
          autoplay={fromGenerate}
          initialIndex={Math.max(Number(params.get("slide")) - 1, 0) || 0}
          upNext={
            nextRole
              ? { label: `For the ${nextRole.label}`, href: `${ZH_ROUTES.brochure(nextRole.brochureId)}?present=1${fromGenerate ? "&from=generate" : ""}` }
              : null
          }
          closeLabel={fromGenerate ? "Go to the folder" : "Back to the brochure"}
          onClose={closePresenter}
        />
      )}
    </div>
  );
}
