"use client";

import {
  ArrowUpRight,
  Check,
  Eye,
  History,
  Laptop,
  Loader2,
  Monitor,
  PencilLine,
  Redo2,
  Rocket,
  Smartphone,
  Tablet,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { BLOCK_TYPE_LABEL } from "@/components/brochure/blocks";
import { TopBarActions } from "@/components/sim/ui";
import { FINDINGS_BY_ID, PROPOSAL_SHORT_TITLE, ROLE_IDS, ROLE_LABEL, SHARE_PATH, SIM_BROCHURE, fmtDateTime } from "@/lib/sim/seed";
import { useBrochureVersions, useSimHydrated, useSimStore, useStudioPages } from "@/lib/sim/store";
import type { Block, BlockType, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { type AppliedRewrite, AiEditPanel, type FindingContext } from "./AiEditPanel";
import { duplicateBlock, duplicatePage, newBlock, newPage } from "./blockTemplates";
import { EvidencePanel, isUnsupported } from "./EvidencePanel";
import { useUndoable } from "./lib/history";
import { canEditBlock, guardBlockChanges, lockInfo } from "./lib/locks";
import { PageOutline } from "./PageOutline";
import { PropertiesPanel } from "./PropertiesPanel";
import { type Device, StudioCanvas } from "./StudioCanvas";
import { Btn, ConfirmDialog, TabPanel, Tabs } from "./ui";

type PanelTab = "properties" | "evidence" | "ai";
const ROLE_OPTIONS = ROLE_IDS.map((r) => ROLE_LABEL[r]);
const AUTOSAVE_MS = 600;

function Segmented<T extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; icon: React.ReactNode }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-lx-line bg-white p-0.5">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="radio"
          aria-checked={value === it.value}
          aria-label={it.label}
          title={it.label}
          onClick={() => onChange(it.value)}
          className={cn(
            "inline-flex h-6 items-center gap-1 rounded px-1.5 text-[12px] font-medium transition-colors [&_svg]:size-3.5",
            value === it.value ? "bg-lx-ink text-white" : "text-lx-muted hover:text-lx-ink",
          )}
        >
          {it.icon}
        </button>
      ))}
    </div>
  );
}

export function StudioWorkspace({ brochureId }: { brochureId: string }) {
  const hydrated = useSimHydrated();
  const { pages: storePages, isDraft, basedOnVersion } = useStudioPages(brochureId);
  const versions = useBrochureVersions(brochureId);
  const setDraftPages = useSimStore((s) => s.setDraftPages);
  const discardDraft = useSimStore((s) => s.discardDraft);
  const setFindingStatus = useSimStore((s) => s.setFindingStatus);
  const params = useSearchParams();
  const findingId = params.get("finding");

  const history = useUndoable<Page[]>(storePages);
  const pages = history.value;

  const [initialized, setInitialized] = React.useState(false);
  const [activePageId, setActivePageId] = React.useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<PanelTab>("properties");
  const [mode, setMode] = React.useState<"edit" | "preview">("edit");
  const [device, setDevice] = React.useState<Device>("desktop");
  const [previewRole, setPreviewRole] = React.useState<string | null>(null);
  const [unlocked, setUnlocked] = React.useState<ReadonlySet<string>>(new Set());
  const [unlockTarget, setUnlockTarget] = React.useState<Block | null>(null);
  const [unlockAck, setUnlockAck] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const [finding, setFinding] = React.useState<FindingContext | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const pendingSummaries = React.useRef<string[]>([]);

  // Initialise the working copy once persisted state is loaded (adjusting state during render).
  if (hydrated && !initialized) {
    setInitialized(true);
    history.reset(storePages);
    let pageId = storePages[0]?.id ?? null;
    let blockId: string | null = null;
    const f = findingId ? FINDINGS_BY_ID[findingId] : undefined;
    if (f) {
      // Exact evidence match first; else a block citing the same source section (the finding may
      // already have been reworked in a later version).
      const section = f.chunkId.replace(/_\d+$/, "_");
      const match = (pred: (b: Block) => boolean) => {
        for (const p of storePages) {
          const hit = p.blocks.find((b) => b.type !== "heading" && pred(b));
          if (hit) return { pageId: p.id, blockId: hit.id };
        }
        return null;
      };
      const hit = match((b) => b.source_chunk_ids.includes(f.chunkId)) ?? match((b) => b.source_chunk_ids.some((c) => c.startsWith(section)));
      if (hit) ({ pageId, blockId } = hit);
      setFinding({
        id: f.id,
        title: f.title,
        treatment: f.treatment,
        suggestedRewrite: f.suggestedRewrite,
        exact: !!match((b) => b.source_chunk_ids.includes(f.chunkId)),
        resolvedInVersion: f.resolvedInVersion,
      });
      setTab("ai");
    }
    setActivePageId(pageId);
    setSelectedBlockId(blockId);
  }

  // Debounced autosave into the sim store draft.
  React.useEffect(() => {
    if (!initialized || !dirty) return;
    const t = window.setTimeout(() => {
      const summaries = [...new Set(pendingSummaries.current)];
      pendingSummaries.current = [];
      setDraftPages(brochureId, pages, summaries.join("; ") || "Edited in Studio");
      setDirty(false);
      setSavedAt(new Date().toISOString());
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(t);
  }, [pages, dirty, initialized, brochureId, setDraftPages]);

  React.useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const commit = React.useCallback(
    (next: Page[], summary: string, coalesceKey?: string) => {
      history.set(next, coalesceKey);
      pendingSummaries.current.push(summary);
      setDirty(true);
    },
    [history],
  );

  const undo = React.useCallback(() => {
    if (!history.canUndo) return;
    history.undo();
    pendingSummaries.current.push("Undid an edit");
    setDirty(true);
  }, [history]);
  const redo = React.useCallback(() => {
    if (!history.canRedo) return;
    history.redo();
    pendingSummaries.current.push("Redid an edit");
    setDirty(true);
  }, [history]);

  // ⌘Z / ⌘⇧Z outside text fields (TipTap and inputs keep their native undo).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const selectedBlock = activePage?.blocks.find((b) => b.id === selectedBlockId) ?? null;

  const updatePage = (pageId: string, fn: (p: Page) => Page, summary: string, key?: string) =>
    commit(
      pages.map((p) => (p.id === pageId ? fn(p) : p)),
      summary,
      key,
    );

  const setBlocks = (next: Block[], summary: string, key?: string) => {
    if (!activePage) return;
    const g = guardBlockChanges(activePage.blocks, next, unlocked);
    if (!g.ok) setToast("Locked blocks can't be changed. Unlock (author) first.");
    updatePage(activePage.id, (p) => ({ ...p, blocks: g.blocks }), summary, key);
  };

  const onCanvasBlocksChange = (next: Block[]) => {
    if (!activePage) return;
    const prev = activePage.blocks;
    const sameSet = prev.length === next.length && prev.every((b) => next.some((n) => n.id === b.id));
    const reordered = sameSet && prev.some((b, i) => next[i]?.id !== b.id);
    if (reordered) return setBlocks(next, `Reordered blocks on ${activePage.title}`);
    const changed = next.find((n) => {
      const o = prev.find((b) => b.id === n.id);
      return o && o !== n;
    });
    setBlocks(next, `Edited ${changed ? BLOCK_TYPE_LABEL[changed.type].toLowerCase() : "block"} on ${activePage.title}`, changed ? `inline:${changed.id}` : undefined);
  };

  const updateBlock = (b: Block, summary: string, key?: string) => {
    if (!activePage) return;
    setBlocks(
      activePage.blocks.map((x) => (x.id === b.id ? b : x)),
      summary,
      key,
    );
  };

  const insertBlock = (type: BlockType) => {
    if (!activePage) return;
    const b = newBlock(type);
    const idx = selectedBlock ? activePage.blocks.findIndex((x) => x.id === selectedBlock.id) + 1 : activePage.blocks.length;
    const next = [...activePage.blocks];
    next.splice(idx, 0, b);
    setBlocks(next, `Added ${BLOCK_TYPE_LABEL[type].toLowerCase()} to ${activePage.title}`);
    setSelectedBlockId(b.id);
    setTab("properties");
  };

  const moveBlock = (id: string, dir: -1 | 1) => {
    if (!activePage) return;
    const i = activePage.blocks.findIndex((b) => b.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= activePage.blocks.length) return;
    const next = [...activePage.blocks];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setBlocks(next, `Reordered blocks on ${activePage.title}`);
  };

  const dupBlock = (id: string) => {
    if (!activePage) return;
    const i = activePage.blocks.findIndex((b) => b.id === id);
    const src = activePage.blocks[i];
    if (!src) return;
    const copy = duplicateBlock(src);
    const next = [...activePage.blocks];
    next.splice(i + 1, 0, copy);
    setBlocks(next, `Duplicated ${BLOCK_TYPE_LABEL[src.type].toLowerCase()} on ${activePage.title}`);
    setSelectedBlockId(copy.id);
  };

  const deleteBlock = (id: string) => {
    if (!activePage) return;
    const b = activePage.blocks.find((x) => x.id === id);
    if (!b) return;
    if (!canEditBlock(b, unlocked)) return setToast("Locked blocks can't be deleted. Unlock (author) first.");
    setBlocks(
      activePage.blocks.filter((x) => x.id !== id),
      `Deleted ${BLOCK_TYPE_LABEL[b.type].toLowerCase()} from ${activePage.title}`,
    );
    setSelectedBlockId(null);
    setToast("Block deleted. Undo with ⌘Z.");
  };

  const onApplyRewrite = (r: AppliedRewrite) => {
    updateBlock(r.block, `AI edit (${r.offline ? "offline sample" : "qwen2.5"}): “${r.instruction}” on ${activePage?.title}${r.checksPassed ? "" : " — values reviewed by author"}`);
    if (finding) {
      setFindingStatus(finding.id, "resolved");
      setFinding(null);
    }
    setToast("Rewrite applied with author approval. Undo with ⌘Z.");
  };

  const confirmUnlock = () => {
    if (!unlockTarget) return;
    const next = new Set(unlocked);
    next.add(unlockTarget.id);
    setUnlocked(next);
    pendingSummaries.current.push(`Unlocked ${BLOCK_TYPE_LABEL[unlockTarget.type].toLowerCase()} for editing (author)`);
    setToast("Unlocked for this session. Changes will need approval before publishing.");
    setUnlockTarget(null);
    setUnlockAck(false);
  };

  const pagesReady = initialized && activePage;
  const latest = versions[versions.length - 1];
  const statusText = !initialized
    ? "Loading…"
    : dirty
      ? "Saving…"
      : savedAt
        ? `Draft saved · ${fmtDateTime(savedAt)}`
        : isDraft
          ? `Draft from v${basedOnVersion}`
          : `v${latest?.version ?? basedOnVersion} · no changes yet`;

  const unsupportedTotal = pages.reduce((n, p) => n + p.blocks.filter(isUnsupported).length, 0);
  const lockStr = selectedBlock ? lockInfo(selectedBlock) : null;
  const selectedEditable = selectedBlock ? canEditBlock(selectedBlock, unlocked) : false;

  return (
    <>
      <TopBarActions>
        <Btn variant="outline" size="sm" onClick={() => window.open(SHARE_PATH, "_blank", "noopener")}>
          Live reader <ArrowUpRight aria-hidden />
        </Btn>
      </TopBarActions>

      {/* Below 1024px: polite notice; the editor needs room for three panes. */}
      <div className="mx-auto max-w-md py-10 text-center lg:hidden">
        <Monitor className="mx-auto size-6 text-lx-muted" aria-hidden />
        <h1 className="mt-3 text-[18px] font-semibold text-lx-ink">Studio works best on desktop</h1>
        <p className="mt-2 text-[13.5px] leading-6 text-lx-muted">
          The editor needs at least 1024px for the page outline, canvas and context panel. Publishing and version history work on any screen.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href={`/app/brochures/${brochureId}/publish`} className="rounded-md border border-lx-line bg-white px-3 py-1.5 text-[13px] font-medium text-lx-ink">
            Publish settings
          </Link>
          <Link href={`/app/brochures/${brochureId}/versions`} className="rounded-md border border-lx-line bg-white px-3 py-1.5 text-[13px] font-medium text-lx-ink">
            Versions
          </Link>
          <Link href={SHARE_PATH} className="rounded-md border border-lx-line bg-white px-3 py-1.5 text-[13px] font-medium text-lx-ink">
            Open reader
          </Link>
        </div>
      </div>

      <div
        className="relative left-1/2 -my-6 hidden h-[calc(100dvh-3.5rem)] min-h-[560px] w-[calc(100vw-15rem)] -translate-x-1/2 flex-col overflow-hidden bg-lx-canvas sm:-my-8 lg:flex"
        data-studio
      >
        {/* ------------------------------------------------------------ toolbar */}
        <div className="flex h-12 shrink-0 items-center gap-3 border-b border-lx-line bg-white px-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-lx-ink">{PROPOSAL_SHORT_TITLE}</p>
            <p className="flex items-center gap-1 text-[11.5px] text-lx-muted" aria-live="polite">
              {dirty ? <Loader2 className="size-3 animate-spin" aria-hidden /> : savedAt ? <Check className="size-3 text-emerald-700" aria-hidden /> : null}
              {statusText}
              {unsupportedTotal > 0 && <span className="ml-2 text-[#9c2a12]">· {unsupportedTotal} unsupported</span>}
            </p>
          </div>

          <div className="flex items-center gap-0.5">
            <Btn variant="ghost" size="icon" onClick={undo} disabled={!history.canUndo} aria-label="Undo (⌘Z)" title="Undo (⌘Z)">
              <Undo2 aria-hidden />
            </Btn>
            <Btn variant="ghost" size="icon" onClick={redo} disabled={!history.canRedo} aria-label="Redo (⌘⇧Z)" title="Redo (⌘⇧Z)">
              <Redo2 aria-hidden />
            </Btn>
          </div>
          <span className="h-5 w-px bg-lx-line" aria-hidden />
          <Segmented
            label="Mode"
            value={mode}
            onChange={setMode}
            items={[
              { value: "edit", label: "Edit", icon: <><PencilLine aria-hidden /> Edit</> },
              { value: "preview", label: "Preview", icon: <><Eye aria-hidden /> Preview</> },
            ]}
          />
          <Segmented
            label="Device preview"
            value={device}
            onChange={setDevice}
            items={[
              { value: "desktop", label: "Desktop", icon: <Laptop aria-hidden /> },
              { value: "tablet", label: "Tablet (768px)", icon: <Tablet aria-hidden /> },
              { value: "mobile", label: "Mobile (390px)", icon: <Smartphone aria-hidden /> },
            ]}
          />
          <label className="relative inline-flex items-center">
            <span className="sr-only">Stakeholder preview</span>
            <Users className="pointer-events-none absolute left-2 size-3.5 text-lx-muted" aria-hidden />
            <select
              value={previewRole ?? ""}
              onChange={(e) => setPreviewRole(e.target.value || null)}
              className={cn(
                "h-7 w-40 rounded-md border bg-white pl-7 pr-2 text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25",
                previewRole ? "border-lx-ink text-lx-ink" : "border-lx-line text-lx-muted",
              )}
            >
              <option value="">All readers</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  Preview as {r}
                </option>
              ))}
            </select>
          </label>
          <span className="h-5 w-px bg-lx-line" aria-hidden />
          {(isDraft || savedAt) && (
            <Btn variant="ghost" size="sm" onClick={() => setDiscardOpen(true)}>
              Discard draft
            </Btn>
          )}
          <Link href={`/app/brochures/${brochureId}/versions`} className={cn("inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-lx-ink hover:bg-lx-cream/70")}>
            <History className="size-3.5" aria-hidden /> Versions
          </Link>
          <Link
            href={`/app/brochures/${brochureId}/publish`}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-lx-accent-ink px-3 text-[12.5px] font-medium text-white hover:bg-[#a8320f]"
          >
            <Rocket className="size-3.5" aria-hidden /> Review &amp; publish
          </Link>
        </div>

        {/* ------------------------------------------------------------ three panes */}
        <div className="flex min-h-0 flex-1">
          <aside className="w-56 shrink-0 border-r border-lx-line bg-lx-canvas 2xl:w-64">
            {initialized && (
              <PageOutline
                pages={pages}
                activePageId={activePage?.id ?? null}
                previewRole={previewRole}
                onSelect={(id) => {
                  setActivePageId(id);
                  setSelectedBlockId(null);
                }}
                onReorder={(next) => commit(next, "Reordered pages")}
                onAdd={() => {
                  const p = newPage(pages.length + 1);
                  commit([...pages, p], "Added a page");
                  setActivePageId(p.id);
                  setSelectedBlockId(null);
                }}
                onDuplicate={(id) => {
                  const i = pages.findIndex((p) => p.id === id);
                  const src = pages[i];
                  if (!src) return;
                  const copy = duplicatePage(src);
                  const next = [...pages];
                  next.splice(i + 1, 0, copy);
                  commit(next.map((p, k) => ({ ...p, order: k + 1 })), `Duplicated page ${src.title}`);
                  setActivePageId(copy.id);
                }}
                onDelete={(id) => {
                  const src = pages.find((p) => p.id === id);
                  if (!src || pages.length <= 1) return;
                  if (src.blocks.some((b) => b.locked)) return setToast("Pages with locked blocks can't be deleted.");
                  const next = pages.filter((p) => p.id !== id).map((p, k) => ({ ...p, order: k + 1 }));
                  commit(next, `Deleted page ${src.title}`);
                  if (activePage?.id === id) setActivePageId(next[0]?.id ?? null);
                  setToast(`Deleted “${src.title}”. Undo with ⌘Z.`);
                }}
              />
            )}
          </aside>

          <main className="lx-grid-bg min-w-0 flex-1 overflow-y-auto" aria-label="Canvas">
            {pagesReady ? (
              <StudioCanvas
                page={activePage}
                theme={SIM_BROCHURE.theme}
                title={PROPOSAL_SHORT_TITLE}
                mode={mode}
                device={device}
                previewRole={previewRole}
                selectedBlockId={selectedBlockId}
                unlocked={unlocked}
                roleOptions={ROLE_OPTIONS}
                onSelectBlock={setSelectedBlockId}
                onBlocksChange={onCanvasBlocksChange}
                onTitleChange={(title) => updatePage(activePage.id, (p) => ({ ...p, title }), `Renamed page to ${title}`, `title:${activePage.id}`)}
                onToggleRole={(r) =>
                  updatePage(
                    activePage.id,
                    (p) => ({ ...p, role_tags: p.role_tags.includes(r) ? p.role_tags.filter((x) => x !== r) : [...p.role_tags, r] }),
                    `Changed stakeholder paths for ${activePage.title}`,
                  )
                }
                onMove={moveBlock}
                onDuplicate={dupBlock}
                onDelete={deleteBlock}
                onAiEdit={(id) => {
                  setSelectedBlockId(id);
                  setTab("ai");
                }}
                onAdd={insertBlock}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[13px] text-lx-muted">
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Loading draft…
              </div>
            )}
          </main>

          <aside className="flex w-[340px] shrink-0 flex-col border-l border-lx-line bg-white 2xl:w-[400px]" aria-label="Context panel">
            <Tabs
              idBase="studio-panel"
              label="Block context"
              value={tab}
              onChange={setTab}
              items={[
                { value: "properties", label: "Properties" },
                {
                  value: "evidence",
                  label: "Evidence",
                  badge:
                    selectedBlock && isUnsupported(selectedBlock) ? (
                      <span className="size-1.5 rounded-full bg-[#d7261e]" aria-label="unsupported" />
                    ) : selectedBlock ? (
                      <span className="text-[11px] tabular-nums text-lx-muted">{selectedBlock.source_chunk_ids.length}</span>
                    ) : undefined,
                },
                { value: "ai", label: "AI edit" },
              ]}
            />
            <div className="min-h-0 flex-1 overflow-y-auto">
              {!selectedBlock || !activePage ? (
                <div className="p-5">
                  <p className="text-[13.5px] font-medium text-lx-ink">{activePage?.title ?? "No page"}</p>
                  <p className="mt-1 text-[12.5px] leading-5 text-lx-muted">
                    Select a block on the canvas to edit its properties, check its source evidence or rewrite it with a prompt.
                  </p>
                  {activePage && (
                    <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                      {[
                        ["Blocks", activePage.blocks.length],
                        ["Locked", activePage.blocks.filter((b) => b.locked).length],
                        ["Unsupported", activePage.blocks.filter(isUnsupported).length],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-md border border-lx-line bg-lx-canvas/60 px-2 py-2">
                          <dd className="text-[18px] font-semibold tabular-nums text-lx-ink">{v}</dd>
                          <dt className="text-[11px] text-lx-muted">{k}</dt>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ) : (
                <>
                  {tab === "properties" && (
                    <TabPanel idBase="studio-panel" value="properties">
                      <PropertiesPanel
                        block={selectedBlock}
                        editable={selectedEditable}
                        lockReason={lockStr?.reason}
                        pageTitle={activePage.title}
                        onChange={(b, key) => updateBlock(b, `Edited ${BLOCK_TYPE_LABEL[b.type].toLowerCase()} on ${activePage.title}`, key)}
                        onRequestUnlock={() => setUnlockTarget(selectedBlock)}
                        onRelock={() => {
                          const next = new Set(unlocked);
                          next.delete(selectedBlock.id);
                          setUnlocked(next);
                        }}
                        onLock={() => updateBlock({ ...selectedBlock, locked: true }, `Locked ${BLOCK_TYPE_LABEL[selectedBlock.type].toLowerCase()} on ${activePage.title}`)}
                      />
                    </TabPanel>
                  )}
                  {tab === "evidence" && (
                    <TabPanel idBase="studio-panel" value="evidence">
                      <EvidencePanel
                        block={selectedBlock}
                        readOnly={!selectedEditable}
                        onChange={(ids) =>
                          // Evidence links are metadata: allowed on locked blocks only once unlocked.
                          updateBlock({ ...selectedBlock, source_chunk_ids: ids }, `Updated evidence on ${activePage.title}`)
                        }
                      />
                    </TabPanel>
                  )}
                  {tab === "ai" && (
                    <TabPanel idBase="studio-panel" value="ai">
                      <AiEditPanel
                        key={`${selectedBlock.id}:${finding?.id ?? ""}`}
                        block={selectedBlock}
                        editable={selectedEditable}
                        lockReason={lockStr?.reason}
                        finding={finding}
                        onRequestUnlock={() => setUnlockTarget(selectedBlock)}
                        onApply={onApplyRewrite}
                      />
                    </TabPanel>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={!!unlockTarget}
        onOpenChange={(o) => {
          if (!o) {
            setUnlockTarget(null);
            setUnlockAck(false);
          }
        }}
        title="Unlock this block?"
        description={
          unlockTarget ? (
            <>
              <span className="font-medium text-lx-ink">{lockInfo(unlockTarget).reason}.</span> Unlocking lets you edit it in this session. The change is
              logged and flagged on the publish checklist for approval.
            </>
          ) : null
        }
        confirmLabel="Unlock (author)"
        confirmDisabled={!unlockAck}
        onConfirm={confirmUnlock}
      >
        <label className="flex items-start gap-2 text-[13px] leading-5 text-lx-ink">
          <input type="checkbox" checked={unlockAck} onChange={(e) => setUnlockAck(e.target.checked)} className="mt-0.5 size-3.5 accent-[#C23A14]" />
          I&apos;m the author of this brochure and accept responsibility for changes to approved content.
        </label>
      </ConfirmDialog>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard the draft?"
        description={`All unpublished edits are removed and Studio returns to v${latest?.version ?? basedOnVersion}. Published versions are not affected.`}
        confirmLabel="Discard draft"
        confirmVariant="danger"
        onConfirm={() => {
          discardDraft(brochureId);
          const base = latest?.pages ?? [];
          history.reset(base);
          pendingSummaries.current = [];
          setDirty(false);
          setSavedAt(null);
          setUnlocked(new Set());
          setActivePageId(base[0]?.id ?? null);
          setSelectedBlockId(null);
          setToast("Draft discarded.");
        }}
      />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center">
        {toast && <p className="pointer-events-auto rounded-md bg-lx-ink px-3.5 py-2 text-[12.5px] text-white shadow-lg">{toast}</p>}
      </div>
    </>
  );
}
