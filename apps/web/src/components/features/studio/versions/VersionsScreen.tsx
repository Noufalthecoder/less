"use client";

import { ArrowRight, CheckCircle2, FileDiff, GitCommitVertical, History, Pencil, RotateCcw, Sigma } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { BLOCK_TYPE_LABEL } from "@/components/brochure/blocks";
import { EvidenceList, PageHeader, Pill, Section } from "@/components/sim/ui";
import { BROCHURE_ID, fmtDateTime } from "@/lib/sim/seed";
import { useBrochureVersions, useLiveVersion, useSimHydrated, useSimStore, useStudioPages } from "@/lib/sim/store";
import type { BrochureVersion } from "@/lib/sim/types";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ADD_CLS, DEL_CLS, InlineDiff } from "../DiffText";
import { type BlockChange, blockText, type ChangeStatus, diffPages, factsAcrossVersions, type PageChange } from "../lib/diff";
import { Btn, ConfirmDialog } from "../ui";

const DRAFT = "draft";

/** Why a version exists (seed versions have a known story; user versions carry it in the label). */
function reasonFor(v: BrochureVersion): string {
  if (v.version === 1) return "Generated from the source proposal";
  if (v.version === 2) return "Improved after reader feedback";
  const parts = v.label.split(" — ");
  return parts.length > 1 ? parts.slice(1).join(" — ") : v.label;
}

const STATUS_STYLE: Record<ChangeStatus, { label: string; cls: string; bar: string }> = {
  same: { label: "Unchanged", cls: "bg-lx-canvas text-lx-muted ring-1 ring-inset ring-lx-line", bar: "bg-transparent" },
  changed: { label: "Changed", cls: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/70", bar: "bg-amber-400" },
  added: { label: "Added", cls: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200/70", bar: "bg-emerald-500" },
  removed: { label: "Removed", cls: "bg-lx-rose text-[#A3241B] ring-1 ring-inset ring-[#B6E2EA]/50", bar: "bg-[#d7261e]" },
};

function StatusTag({ status }: { status: ChangeStatus }) {
  const s = STATUS_STYLE[status];
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-1.5 py-px text-[10.5px] font-medium", s.cls)}>{s.label}</span>;
}

function BlockCell({ change, side }: { change: BlockChange; side: "before" | "after" }) {
  const block = side === "before" ? change.before : change.after;
  if (!block) return <div className="hidden rounded-md border border-dashed border-lx-line bg-lx-canvas/40 sm:block" aria-hidden />;
  const text = blockText(block);
  const showDiff = change.status === "changed" && change.words;
  return (
    <div
      className={cn(
        "min-w-0 rounded-md border bg-white px-3 py-2",
        change.status === "same" ? "border-lx-line" : change.status === "changed" ? "border-amber-200" : change.status === "added" ? "border-emerald-200" : "border-[#f5c2b8]",
      )}
    >
      <div className="mb-1 flex items-center gap-1.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-lx-muted">{BLOCK_TYPE_LABEL[block.type]}</span>
        {block.locked && <span className="text-[10.5px] text-amber-700">· locked</span>}
      </div>
      {showDiff ? (
        <InlineDiff
          segments={change.words!.filter((s) => (side === "before" ? s.op !== "add" : s.op !== "del"))}
          className="text-[12.5px] leading-5"
        />
      ) : (
        <p
          className={cn(
            "whitespace-pre-line break-words text-[12.5px] leading-5",
            change.status === "same" && "line-clamp-2 text-lx-muted",
            change.status === "added" && "text-lx-ink",
            change.status === "removed" && "text-[#7a2410] line-through decoration-[#d7261e]/40",
          )}
        >
          {text}
        </p>
      )}
      {side === "after" && change.status !== "same" && block.source_chunk_ids.length > 0 && (
        <EvidenceList chunkIds={block.source_chunk_ids} className="mt-2" />
      )}
    </div>
  );
}

function PageCompare({ page, showSame }: { page: PageChange; showSame: boolean }) {
  const rows = page.blocks.filter((b) => showSame || b.status !== "same");
  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-2 gap-2 sm:grid">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-lx-muted">Before</p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-lx-muted">After</p>
      </div>
      {page.before && page.after && page.before.title !== page.after.title && (
        <p className="text-[12.5px] text-lx-ink">
          Page title: <del className={DEL_CLS}>{page.before.title}</del> <ins className={cn(ADD_CLS, "no-underline")}>{page.after.title}</ins>
        </p>
      )}
      {rows.length === 0 && <p className="rounded-md border border-lx-line bg-white px-3 py-4 text-center text-[12.5px] text-lx-muted">No block changes on this page.</p>}
      <ol className="space-y-2">
        {rows.map((c) => (
          <li key={c.id} className="relative">
            <div className="mb-1 flex items-center gap-1.5 sm:hidden">
              <StatusTag status={c.status} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <BlockCell change={c} side="before" />
              <BlockCell change={c} side="after" />
            </div>
            {c.status !== "same" && (
              <span className="absolute -left-3 top-1 hidden sm:block">
                <span className={cn("block h-4 w-1 rounded-full", STATUS_STYLE[c.status].bar)} aria-hidden />
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function VersionsScreen({ brochureId }: { brochureId: string }) {
  const hydrated = useSimHydrated();
  const router = useRouter();
  const versions = useBrochureVersions(brochureId);
  const liveOrLatest = useLiveVersion(brochureId);
  const liveNumber = useSimStore((st) => st.publish[brochureId]?.liveVersion);
  // Unpublished brochures (ZenoHosp before release) have no live version.
  const live = liveNumber === 0 || (liveNumber === undefined && brochureId !== BROCHURE_ID) ? undefined : liveOrLatest;
  const { pages: draftPages, isDraft, basedOnVersion } = useStudioPages(brochureId);
  const draft = useSimStore((s) => s.drafts[brochureId]);
  const discardDraft = useSimStore((s) => s.discardDraft);
  const ensureDraft = useSimStore((s) => s.ensureDraft);
  const setDraftPages = useSimStore((s) => s.setDraftPages);

  const options = React.useMemo(() => {
    const list = versions.map((v) => ({ key: String(v.version), label: `v${v.version}`, pages: v.pages }));
    if (isDraft) list.push({ key: DRAFT, label: "Current draft", pages: draftPages });
    return list;
  }, [versions, isDraft, draftPages]);

  const [a, setA] = React.useState("1");
  const [b, setB] = React.useState("2");
  const [pageId, setPageId] = React.useState<string | null>(null);
  const [showSame, setShowSame] = React.useState(false);
  const [restore, setRestore] = React.useState<BrochureVersion | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  const before = options.find((o) => o.key === a) ?? options[0];
  const after = options.find((o) => o.key === b) ?? options[options.length - 1];
  const pages: PageChange[] = React.useMemo(() => (before && after ? diffPages(before.pages, after.pages) : []), [before, after]);
  const facts = React.useMemo(() => (before && after ? factsAcrossVersions(before.pages, after.pages) : []), [before, after]);
  const changedFacts = facts.filter((f) => f.kind === "changed" || f.kind === "removed");
  const newFacts = facts.filter((f) => f.kind === "added");
  const activePage = pages.find((p) => p.id === pageId) ?? pages.find((p) => p.status !== "same") ?? pages[0];
  const totals = pages.reduce(
    (t, p) => ({ changed: t.changed + p.counts.changed, added: t.added + p.counts.added, removed: t.removed + p.counts.removed }),
    { changed: 0, added: 0, removed: 0 },
  );

  React.useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const compare = (x: string, y: string) => {
    setA(x);
    setB(y);
    setPageId(null);
    document.getElementById("compare")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const doRestore = (v: BrochureVersion) => {
    discardDraft(brochureId);
    ensureDraft(brochureId);
    setDraftPages(brochureId, structuredClone(v.pages) as Page[], `Restored v${v.version} as draft`);
    setToast(`v${v.version} restored as a draft. Open Studio to edit, then publish.`);
  };

  const timeline = [...versions].reverse();

  return (
    <div>
      <PageHeader
        eyebrow="Versions"
        title="Version history"
        description="Every publish is a snapshot. Compare any two versions page by page, check that no numbers changed by accident, and restore an earlier version as a draft."
        meta={hydrated && live ? <Pill tone="success">Live · v{live.version}</Pill> : null}
        actions={
          <Link href={`/app/brochures/${brochureId}/studio`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-lx-line bg-white px-3 text-[13.5px] font-medium text-lx-ink hover:bg-lx-canvas">
            <Pencil className="size-4" aria-hidden /> Open Studio
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        {/* ---------------------------------------------------------------- timeline */}
        <Section title="Timeline" flush className="xl:self-start">
          <ol className="relative px-5 py-4">
            <span className="absolute bottom-6 left-[29px] top-6 w-px bg-lx-line" aria-hidden />
            {isDraft && draft && (
              <li className="relative flex gap-3 pb-5">
                <span className="relative z-10 mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border border-dashed border-lx-muted/60 bg-white" aria-hidden>
                  <Pencil className="size-2.5 text-lx-muted" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[13.5px] font-semibold text-lx-ink">Current draft</p>
                    <Pill>Unpublished</Pill>
                  </div>
                  <p className="text-[12px] text-lx-muted">
                    From v{basedOnVersion} · {draft.edits.length} edit{draft.edits.length === 1 ? "" : "s"} · {fmtDateTime(draft.updatedAt)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Btn size="sm" variant="outline" onClick={() => compare(String(live?.version ?? basedOnVersion), DRAFT)}>
                      <FileDiff aria-hidden /> Compare with live
                    </Btn>
                    <Link href={`/app/brochures/${brochureId}/publish`} className="inline-flex h-7 items-center rounded-md px-2 text-[12.5px] font-medium text-lx-accent-ink hover:underline">
                      Review &amp; publish
                    </Link>
                  </div>
                </div>
              </li>
            )}
            {timeline.map((v, i) => {
              const isLive = v.version === live?.version;
              const prev = versions.find((x) => x.version === v.version - 1);
              const summary = [...new Set(v.changeSummary)].slice(0, 4);
              return (
                <li key={v.version} className={cn("relative flex gap-3", i < timeline.length - 1 && "pb-5")}>
                  <span
                    className={cn(
                      "relative z-10 mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full",
                      isLive ? "bg-emerald-600 text-white" : "border border-lx-line bg-white text-lx-muted",
                    )}
                    aria-hidden
                  >
                    {isLive ? <CheckCircle2 className="size-3" /> : <GitCommitVertical className="size-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[13.5px] font-semibold text-lx-ink">v{v.version}</p>
                      {isLive ? <Pill tone="success">Live</Pill> : v.status === "draft" ? <Pill>Saved, not published</Pill> : <Pill>Superseded</Pill>}
                    </div>
                    <p className="text-[13px] leading-5 text-lx-ink">{reasonFor(v)}</p>
                    <p className="text-[12px] text-lx-muted">
                      {v.publishedAt ? `Published ${fmtDateTime(v.publishedAt)}` : `Saved ${fmtDateTime(v.createdAt)}`} · {v.author}
                    </p>
                    {summary.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5">
                        {summary.map((c) => (
                          <li key={c} className="flex gap-1.5 text-[12px] leading-5 text-lx-ink/80">
                            <span className="mt-2 size-1 shrink-0 rounded-full bg-lx-muted/60" aria-hidden />
                            <span className="min-w-0">{c}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {prev && (
                        <Btn size="sm" variant="outline" onClick={() => compare(String(prev.version), String(v.version))}>
                          <FileDiff aria-hidden /> Compare with v{prev.version}
                        </Btn>
                      )}
                      <Btn size="sm" variant="ghost" onClick={() => setRestore(v)}>
                        <RotateCcw aria-hidden /> Restore as draft
                      </Btn>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Section>

        {/* ---------------------------------------------------------------- compare */}
        <div id="compare" className="min-w-0 scroll-mt-20 space-y-5">
          <Section
            title="Compare"
            description="Block-level diff, page by page. Word changes are highlighted inside changed blocks."
            actions={<History className="size-4 text-lx-muted" aria-hidden />}
          >
            <div className="flex flex-wrap items-end gap-2">
              {(
                [
                  ["Before", a, setA],
                  ["After", b, setB],
                ] as const
              ).map(([label, value, setter], i) => (
                <React.Fragment key={label}>
                  {i === 1 && <ArrowRight className="mb-2.5 size-4 text-lx-muted" aria-hidden />}
                  <label className="min-w-0 flex-1 sm:flex-none">
                    <span className="text-[12px] font-medium text-lx-muted">{label}</span>
                    <select
                      value={value}
                      onChange={(e) => {
                        setter(e.target.value);
                        setPageId(null);
                      }}
                      className="mt-1 h-9 w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25 sm:w-44"
                    >
                      {options.map((o) => (
                        <option key={o.key} value={o.key}>
                          {o.label}
                          {o.key === String(live?.version) ? " (live)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                </React.Fragment>
              ))}
              <div className="flex w-full flex-wrap gap-1.5 sm:ml-auto sm:w-auto sm:pb-1.5">
                <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium", STATUS_STYLE.changed.cls)}>{totals.changed} changed</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium", STATUS_STYLE.added.cls)}>{totals.added} added</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium", STATUS_STYLE.removed.cls)}>{totals.removed} removed</span>
              </div>
            </div>

            {/* Facts check */}
            <div className="mt-5 rounded-lg border border-lx-line bg-lx-canvas/50 p-4">
              <div className="flex items-center gap-2">
                <Sigma className="size-4 text-lx-muted" aria-hidden />
                <h3 className="text-[13.5px] font-semibold text-lx-ink">Facts check</h3>
                <span className="text-[12px] text-lx-muted">
                  {before?.label} → {after?.label}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-[12px] font-medium text-lx-muted">Numbers changed in existing blocks</dt>
                  <dd className="mt-1">
                    {changedFacts.length === 0 ? (
                      <p className="flex items-center gap-1.5 text-[13px] font-medium text-emerald-800">
                        <CheckCircle2 className="size-4" aria-hidden /> None
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {changedFacts.map((f) => (
                          <li key={f.blockId + f.kind} className="text-[12.5px] leading-5 text-lx-ink">
                            <span className="text-lx-muted">{f.pageTitle}: </span>
                            {f.before.length > 0 && <del className={DEL_CLS}>{f.before.join(", ")}</del>}
                            {f.after.length > 0 && (
                              <>
                                {" → "}
                                <ins className={cn(ADD_CLS, "no-underline")}>{f.after.join(", ")}</ins>
                              </>
                            )}
                            {f.kind === "removed" && <span className="text-lx-muted"> (block removed)</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-medium text-lx-muted">New figures introduced by new blocks</dt>
                  <dd className="mt-1">
                    {newFacts.length === 0 ? (
                      <p className="text-[13px] text-lx-ink">None</p>
                    ) : (
                      <ul className="space-y-1">
                        {newFacts.slice(0, 6).map((f) => (
                          <li key={f.blockId} className="text-[12.5px] leading-5 text-lx-ink">
                            <span className="text-lx-muted">{f.pageTitle}: </span>
                            {f.after.slice(0, 4).join(", ")}
                            {f.after.length > 4 ? "…" : ""}
                          </li>
                        ))}
                        {newFacts.length > 6 && <li className="text-[12px] text-lx-muted">+{newFacts.length - 6} more</li>}
                      </ul>
                    )}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-[11.5px] leading-4 text-lx-muted">
                Deterministic check of numbers, amounts (₹ with Indian grouping), percentages and dates. New figures should cite the source or the author addendum.
              </p>
            </div>
          </Section>

          {pages.length > 0 && activePage && (
            <Section flush>
              <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)]">
                <nav aria-label="Pages in comparison" className="border-b border-lx-line p-2 lg:border-b-0 lg:border-r">
                  <label className="block p-1 lg:hidden">
                    <span className="sr-only">Page</span>
                    <select
                      value={activePage.id}
                      onChange={(e) => setPageId(e.target.value)}
                      className="h-9 w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink"
                    >
                      {pages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} — {STATUS_STYLE[p.status].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <ol className="hidden space-y-0.5 lg:block">
                    {pages.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => setPageId(p.id)}
                          aria-current={p.id === activePage.id ? "true" : undefined}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px]",
                            p.id === activePage.id ? "bg-lx-cream/70 font-medium text-lx-ink" : "text-lx-ink/80 hover:bg-lx-canvas",
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{p.title}</span>
                          {p.status === "same" ? (
                            <span className="text-[11px] text-lx-muted">{p.moved ? "moved" : "—"}</span>
                          ) : (
                            <StatusTag status={p.status} />
                          )}
                        </button>
                      </li>
                    ))}
                  </ol>
                </nav>
                <div className="min-w-0 p-4 sm:p-5 sm:pl-7">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <h3 className="truncate text-[14px] font-semibold text-lx-ink">{activePage.title}</h3>
                      <StatusTag status={activePage.status} />
                      {activePage.moved && <Pill>Moved</Pill>}
                    </div>
                    <label className="flex items-center gap-1.5 text-[12.5px] text-lx-muted">
                      <input type="checkbox" checked={showSame} onChange={(e) => setShowSame(e.target.checked)} className="size-3.5 accent-[#151823]" />
                      Show unchanged blocks
                    </label>
                  </div>
                  <PageCompare page={activePage} showSame={showSame} />
                </div>
              </div>
            </Section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!restore}
        onOpenChange={(o) => !o && setRestore(null)}
        title={restore ? `Restore v${restore.version} as a draft?` : ""}
        description={
          restore
            ? `Studio opens a new draft with v${restore.version}'s pages. ${isDraft ? "Your current unpublished draft is replaced. " : ""}The live link keeps serving v${live?.version} until you publish.`
            : ""
        }
        confirmLabel="Restore as draft"
        onConfirm={() => restore && doRestore(restore)}
      />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
        {toast && (
          <p className="pointer-events-auto flex items-center gap-3 rounded-md bg-lx-ink px-3.5 py-2 text-[12.5px] text-white shadow-lg">
            {toast}
            <button type="button" onClick={() => router.push(`/app/brochures/${brochureId}/studio`)} className="font-medium underline underline-offset-2">
              Open Studio
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
