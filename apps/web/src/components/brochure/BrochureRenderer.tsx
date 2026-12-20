"use client";

import { MessageCircleQuestion } from "lucide-react";
import dynamic from "next/dynamic";
import * as React from "react";
import { MotionCanvas } from "@/components/motion/MotionCanvas";
import type { MotionSpec } from "@/components/motion/presets";
import { Button } from "@/components/ui/button";
import type { Block, Brochure, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BlockRenderer, type BlockSelectInfo, type RenderMode } from "./BlockRenderer";
import type { BlockChromeState } from "./EditableBlockList";

// Studio-only code (dnd-kit + TipTap) is split out so the reader bundle stays small.
const EditableBlockList = dynamic(() => import("./EditableBlockList").then((m) => m.EditableBlockList), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading editor…</p>,
});

export interface AskTarget {
  pageId: string;
  block: Block;
  selectedText?: string;
}

export interface BrochureRendererProps {
  brochure: Pick<Brochure, "theme" | "title">;
  page: Page;
  mode?: RenderMode;
  /** Block currently attached as chat context (read) or selected (edit). */
  selectedBlockId?: string | null;
  onSelectBlock?: (target: AskTarget | null) => void;
  /** Read mode: the reader pressed "Ask about this". */
  onAsk?: (target: AskTarget) => void;
  /** Edit mode: blocks were reordered or edited. */
  onBlocksChange?: (blocks: Block[]) => void;
  /** Edit mode: whether a block may be edited inline (default `!block.locked`). */
  canEditBlock?: (block: Block) => boolean;
  /** Edit mode: per-block overlay (toolbar, lock state, evidence flags). */
  renderBlockChrome?: (block: Block, state: BlockChromeState) => React.ReactNode;
  /** Read mode: decorative WebGPU backdrop for this page (hero on the cover, band elsewhere). */
  motion?: MotionSpec | null;
  className?: string;
}

interface FloatingAction {
  block: Block;
  selectedText?: string;
  top: number;
  left: number;
}

/** Group consecutive metric blocks so they lay out as a row of cards. */
function groupBlocks(blocks: Block[]): (Block | Block[])[] {
  const out: (Block | Block[])[] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (b.type === "metric" && Array.isArray(last)) last.push(b);
    else if (b.type === "metric") out.push([b]);
    else out.push(b);
  }
  return out;
}

export function BrochureRenderer({
  brochure,
  page,
  mode = "read",
  selectedBlockId,
  onSelectBlock,
  onAsk,
  onBlocksChange,
  canEditBlock,
  renderBlockChrome,
  motion,
  className,
}: BrochureRendererProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [floating, setFloating] = React.useState<FloatingAction | null>(null);

  // Reset the floating action when the page changes (adjusting state during render).
  const [floatingPageId, setFloatingPageId] = React.useState(page.id);
  if (floatingPageId !== page.id) {
    setFloatingPageId(page.id);
    setFloating(null);
  }

  const handleSelect = React.useCallback(
    (info: BlockSelectInfo) => {
      const target: AskTarget = { pageId: page.id, block: info.block, selectedText: info.selectedText };
      onSelectBlock?.(target);
      if (mode !== "read" || !onAsk) return;
      const c = containerRef.current?.getBoundingClientRect();
      if (!c) return;
      const r = info.anchorRect;
      setFloating({
        block: info.block,
        selectedText: info.selectedText,
        top: Math.max(r.top - c.top, 0),
        left: Math.min(Math.max(r.left - c.left + r.width / 2, 72), Math.max(c.width - 72, 72)),
      });
    },
    [mode, onAsk, onSelectBlock, page.id],
  );

  const clear = () => {
    setFloating(null);
    onSelectBlock?.(null);
  };

  const style = {
    "--brand": brochure.theme.primary,
    fontFamily: brochure.theme.font ? `${brochure.theme.font}, var(--font-sans)` : undefined,
  } as React.CSSProperties;

  const renderBlock = (b: Block) => (
    <BlockRenderer
      key={b.id}
      block={b}
      mode="read"
      selected={selectedBlockId === b.id || floating?.block.id === b.id}
      onSelect={onAsk || onSelectBlock ? handleSelect : undefined}
    />
  );

  return (
    <div
      ref={containerRef}
      style={style}
      className={cn("relative", className)}
      data-page-id={page.id}
      onKeyDown={(e) => {
        if (e.key === "Escape" && floating) {
          e.stopPropagation();
          clear();
        }
      }}
      onMouseDown={(e) => {
        // Clicking empty space dismisses the action.
        if (floating && !(e.target as HTMLElement).closest("[data-block-id],[data-ask-action]")) clear();
      }}
    >
      <article aria-label={page.title} className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {mode === "read" && motion && (
          <MotionCanvas
            spec={motion}
            className={cn(
              "rounded-xl ring-1 ring-black/[0.04] ring-inset",
              motion.variant === "hero" ? "h-36 sm:h-48" : "h-10 sm:h-12",
            )}
          />
        )}
        {mode === "edit" ? (
          <EditableBlockList
            blocks={page.blocks}
            selectedBlockId={selectedBlockId ?? null}
            onSelect={(b) => onSelectBlock?.(b ? { pageId: page.id, block: b } : null)}
            onChange={(blocks) => onBlocksChange?.(blocks)}
            canEdit={canEditBlock}
            renderChrome={renderBlockChrome}
          />
        ) : (
          groupBlocks(page.blocks).map((g) =>
            Array.isArray(g) ? (
              <div key={g.map((b) => b.id).join("+")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.map(renderBlock)}
              </div>
            ) : (
              renderBlock(g)
            ),
          )
        )}
        {page.blocks.length === 0 && <p className="text-sm text-muted-foreground">This page has no content yet.</p>}
      </article>

      {mode === "read" && floating && onAsk && (
        <div
          data-ask-action
          className="absolute z-30 -translate-x-1/2 -translate-y-[calc(100%+8px)]"
          style={{ top: floating.top, left: floating.left }}
        >
          <Button
            size="sm"
            variant="brand"
            className="shadow-lg"
            autoFocus
            aria-label={floating.selectedText ? "Ask about the selected text" : "Ask about this block"}
            onClick={() => {
              onAsk({ pageId: page.id, block: floating.block, selectedText: floating.selectedText });
              setFloating(null);
            }}
          >
            <MessageCircleQuestion aria-hidden /> Ask about this
          </Button>
        </div>
      )}
    </div>
  );
}
