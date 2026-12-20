"use client";

import { AlertTriangle, ArrowDown, ArrowUp, Copy, Loader2, Lock, LockOpen, Plus, RotateCw, Sparkles, Trash2 } from "lucide-react";
import * as React from "react";
import { BLOCK_TYPE_LABEL } from "@/components/brochure/blocks";
import { BrochureRenderer } from "@/components/brochure/BrochureRenderer";
import { useTranslatedPages, useTranslatedStrings } from "@/lib/i18n/useTranslation";
import type { Block, BlockType, BrochureTheme, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ADDABLE_BLOCKS } from "./blockTemplates";
import { isUnsupported } from "./EvidencePanel";
import { canEditBlock, lockInfo } from "./lib/locks";

export type Device = "desktop" | "tablet" | "mobile";
export const DEVICE_WIDTH: Record<Device, number> = { desktop: 880, tablet: 768, mobile: 390 };

export interface CanvasProps {
  page: Page;
  theme: BrochureTheme;
  title: string;
  mode: "edit" | "preview";
  device: Device;
  previewRole: string | null;
  /** Preview mode: language the page is shown in (default English). */
  language?: string;
  selectedBlockId: string | null;
  unlocked: ReadonlySet<string>;
  roleOptions: string[];
  onSelectBlock: (id: string | null) => void;
  onBlocksChange: (blocks: Block[]) => void;
  onTitleChange: (title: string) => void;
  onToggleRole: (role: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onAiEdit: (id: string) => void;
  onAdd: (type: BlockType) => void;
}

function ToolButton({ label, onClick, children, disabled, tone }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean; tone?: "danger" | "accent" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11.5px] font-medium text-lx-ink/80 transition-colors hover:bg-lx-cream hover:text-lx-ink disabled:pointer-events-none disabled:opacity-30",
        tone === "danger" && "hover:bg-[#fff1ee] hover:text-[#9c2a12]",
        tone === "accent" && "text-lx-accent-ink hover:bg-[#fff1ee] hover:text-lx-accent-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Scale factor that fits `width` into the observed element (never upscales). */
function useFitScale(width: number) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [avail, setAvail] = React.useState<number | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setAvail(e ? e.contentRect.width : null));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = avail ? Math.min(1, avail / width) : 1;
  return { ref, scale: Math.round(scale * 100) / 100 };
}

export function StudioCanvas(props: CanvasProps) {
  const { page, theme, title, mode, device, previewRole, selectedBlockId, unlocked, roleOptions } = props;
  const [addOpen, setAddOpen] = React.useState(false);
  const { ref: fitRef, scale } = useFitScale(DEVICE_WIDTH[device]);
  const inPath = previewRole ? page.role_tags.includes(previewRole) : true;

  // Preview renders the current (possibly just edited) page in the chosen language.
  const previewLang = mode === "preview" ? (props.language ?? "en") : "en";
  const pageList = React.useMemo(() => [page], [page]);
  const translation = useTranslatedPages(pageList, previewLang);
  const titleT = useTranslatedStrings([title], previewLang);
  const shownPage = translation.pages[0] ?? page;

  const chrome = (b: Block, s: { selected: boolean }) => {
    const info = lockInfo(b);
    const editable = canEditBlock(b, unlocked);
    const idx = page.blocks.findIndex((x) => x.id === b.id);
    return (
      <>
        {(b.locked || isUnsupported(b)) && (
          <div className="pointer-events-none absolute -top-2.5 left-7 z-10 flex gap-1">
            {b.locked && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[10.5px] font-medium shadow-sm",
                  editable ? "border-lx-line bg-white text-lx-ink/80" : "border-amber-200 bg-amber-50 text-amber-800",
                )}
              >
                {editable ? <LockOpen className="size-2.5" aria-hidden /> : <Lock className="size-2.5" aria-hidden />}
                {editable ? "Unlocked by author" : `Locked · ${info.owner}`}
              </span>
            )}
            {isUnsupported(b) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#f5c2b8] bg-[#fff7f5] px-1.5 py-px text-[10.5px] font-medium text-[#9c2a12] shadow-sm">
                <AlertTriangle className="size-2.5" aria-hidden /> No evidence
              </span>
            )}
          </div>
        )}
        {s.selected && (
          <div
            role="toolbar"
            aria-label={`${BLOCK_TYPE_LABEL[b.type]} block actions`}
            className="absolute -top-4 right-2 z-20 flex items-center gap-0.5 rounded-md border border-lx-line bg-white px-1 py-0.5 shadow-[0_6px_20px_-10px_rgba(30,25,20,0.35)]"
          >
            <span className="px-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-lx-muted">{BLOCK_TYPE_LABEL[b.type]}</span>
            <span className="mx-0.5 h-4 w-px bg-lx-line" aria-hidden />
            <ToolButton label="Move up" onClick={() => props.onMove(b.id, -1)} disabled={idx <= 0}>
              <ArrowUp className="size-3.5" aria-hidden />
            </ToolButton>
            <ToolButton label="Move down" onClick={() => props.onMove(b.id, 1)} disabled={idx >= page.blocks.length - 1}>
              <ArrowDown className="size-3.5" aria-hidden />
            </ToolButton>
            <ToolButton label="Duplicate block" onClick={() => props.onDuplicate(b.id)}>
              <Copy className="size-3.5" aria-hidden />
            </ToolButton>
            <ToolButton label={editable ? "Delete block" : "Locked blocks can't be deleted"} onClick={() => props.onDelete(b.id)} disabled={!editable} tone="danger">
              <Trash2 className="size-3.5" aria-hidden />
            </ToolButton>
            <span className="mx-0.5 h-4 w-px bg-lx-line" aria-hidden />
            <ToolButton label="AI edit this block" onClick={() => props.onAiEdit(b.id)} tone="accent">
              <Sparkles className="size-3.5" aria-hidden /> AI edit
            </ToolButton>
          </div>
        )}
      </>
    );
  };

  return (
    <div
      ref={fitRef}
      className="relative mx-6 flex min-h-full justify-center py-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) props.onSelectBlock(null);
      }}
    >
      {scale < 1 && (
        <span className="absolute right-0 top-1 rounded bg-white/80 px-1.5 text-[10.5px] tabular-nums text-lx-muted" aria-label={`Zoomed to ${Math.round(scale * 100)}% to fit`}>
          {Math.round(scale * 100)}% · {DEVICE_WIDTH[device]}px
        </span>
      )}
      <div className="flex flex-col items-center">
      {mode === "edit" && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5" style={{ width: Math.max(DEVICE_WIDTH[device] * scale, 340) }}>
          <label htmlFor="studio-page-title" className="sr-only">
            Page title
          </label>
          <input
            id="studio-page-title"
            value={page.title}
            onChange={(e) => props.onTitleChange(e.target.value)}
            className="min-w-[11rem] flex-1 rounded bg-transparent px-1 text-[14px] font-semibold text-lx-ink hover:bg-white/70 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e6d6b8]"
          />
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Stakeholder paths for this page">
            <span className="mr-0.5 text-[11px] text-lx-muted">First for</span>
            {roleOptions.map((r) => {
              const on = page.role_tags.includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => props.onToggleRole(r)}
                  className={cn(
                    "rounded-full border px-1.5 py-px text-[10.5px] transition-colors",
                    on ? "border-[#e6d6b8] bg-lx-cream text-lx-ink" : "border-dashed border-[#e4dccb] bg-white/60 text-lx-muted hover:text-lx-ink",
                  )}
                >
                  {r === "Product Manager" ? "PM" : r}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="relative shrink-0" style={{ width: DEVICE_WIDTH[device], zoom: scale }}>
        {previewRole && !inPath && (
          <p className="mb-3 rounded-md border border-lx-line bg-white px-3 py-2 text-[12px] text-lx-muted">
            Not in the {previewRole} path — this reader sees it after their recommended pages.
          </p>
        )}
        <div
          className={cn(
            "rounded-xl border border-lx-line bg-white shadow-[0_1px_2px_rgba(30,25,20,0.04),0_12px_40px_-24px_rgba(30,25,20,0.25)]",
            device === "mobile" ? "px-5 py-6" : device === "tablet" ? "px-9 py-9" : "px-14 py-12",
          )}
        >
          {mode === "preview" && (
            <p lang={previewLang} className="mb-6 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">
              {titleT.tr(title)}
            </p>
          )}
          {mode === "preview" && translation.loading && (
            <p className="mb-4 inline-flex items-center gap-1.5 text-[12px] text-lx-muted" role="status">
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Translating…
            </p>
          )}
          {mode === "preview" && translation.error && (
            <p role="alert" className="mb-4 flex items-center gap-2 rounded-md border border-[#f3d2c5] bg-[#fff6f2] px-3 py-2 text-[12px] text-[#9c2a12]">
              <span className="flex-1">{translation.error} Untranslated text stays in English until then.</span>
              <button type="button" onClick={translation.retry} className="inline-flex items-center gap-1 font-medium hover:underline">
                <RotateCw className="size-3" aria-hidden /> Retry
              </button>
            </p>
          )}

          <BrochureRenderer
            brochure={{ theme, title }}
            page={mode === "edit" ? page : shownPage}
            mode={mode === "edit" ? "edit" : "read"}
            selectedBlockId={mode === "edit" ? selectedBlockId : null}
            onSelectBlock={mode === "edit" ? (t) => props.onSelectBlock(t?.block.id ?? null) : undefined}
            onBlocksChange={props.onBlocksChange}
            canEditBlock={(b) => canEditBlock(b, unlocked)}
            renderBlockChrome={chrome}
          />

          {mode === "edit" && (
            <div className="mt-8">
              {addOpen ? (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-[#e6d6b8] bg-lx-canvas/60 p-2" role="group" aria-label="Add a block">
                  {ADDABLE_BLOCKS.map((t) => (
                    <button
                      key={t.type}
                      type="button"
                      onClick={() => {
                        props.onAdd(t.type);
                        setAddOpen(false);
                      }}
                      className="rounded-md border border-lx-line bg-white px-2.5 py-1 text-[12px] text-lx-ink hover:border-[#e6d6b8] hover:bg-lx-cream/50"
                    >
                      {t.label}
                    </button>
                  ))}
                  <button type="button" onClick={() => setAddOpen(false)} className="ml-auto px-2 text-[12px] text-lx-muted hover:text-lx-ink">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-lx-line py-2.5 text-[12.5px] text-lx-muted transition-colors hover:border-[#e6d6b8] hover:bg-lx-canvas/60 hover:text-lx-ink"
                >
                  <Plus className="size-3.5" aria-hidden /> Add block{selectedBlockId ? " below selection" : ""}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
