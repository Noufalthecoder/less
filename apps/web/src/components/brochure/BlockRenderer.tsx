"use client";

import { Lock } from "lucide-react";
import * as React from "react";
import { Badge } from "@/components/ui/badge";
import type { Block } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BLOCK_TYPE_LABEL, BlockContent, describeBlock } from "./blocks";

export type RenderMode = "read" | "edit";

export interface BlockSelectInfo {
  block: Block;
  /** Text the reader highlighted inside the block, if any. */
  selectedText?: string;
  /** Viewport rect to anchor the floating action to (selection rect, else block rect). */
  anchorRect: DOMRect;
}

export interface BlockRendererProps {
  block: Block;
  mode?: RenderMode;
  selected?: boolean;
  onSelect?: (info: BlockSelectInfo) => void;
  /** Replaces the default content renderer (Studio inline editors). */
  contentOverride?: React.ReactNode;
  /** Rendered before the content (e.g. Studio drag handle). */
  leading?: React.ReactNode;
  /**
   * Edit mode: overlay rendered inside the block (toolbar, lock state, evidence flags).
   * When provided it replaces the default "Locked" badge.
   */
  chrome?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

export const BlockRenderer = React.forwardRef<HTMLDivElement, BlockRendererProps>(function BlockRenderer(
  { block, mode = "read", selected = false, onSelect, contentOverride, leading, chrome, className, style },
  forwardedRef,
) {
  const innerRef = React.useRef<HTMLDivElement | null>(null);
  const setRef = (el: HTMLDivElement | null) => {
    innerRef.current = el;
    if (typeof forwardedRef === "function") forwardedRef(el);
    else if (forwardedRef) forwardedRef.current = el;
  };

  const emitSelect = (useTextSelection: boolean) => {
    const el = innerRef.current;
    if (!el || !onSelect) return;
    let selectedText: string | undefined;
    let anchorRect = el.getBoundingClientRect();
    if (useTextSelection && typeof window !== "undefined") {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        const text = sel.toString().trim();
        if (text) {
          selectedText = truncate(text, 1000);
          const r = sel.getRangeAt(0).getBoundingClientRect();
          if (r.width || r.height) anchorRect = r;
        }
      }
    }
    onSelect({ block, selectedText, anchorRect });
  };

  const label = `${BLOCK_TYPE_LABEL[block.type]}: ${truncate(describeBlock(block), 80)}`;
  const interactive = mode === "read" && !!onSelect;

  return (
    <div
      ref={setRef}
      data-block-id={block.id}
      data-block-type={block.type}
      data-locked={block.locked || undefined}
      tabIndex={onSelect ? 0 : undefined}
      role={onSelect ? "group" : undefined}
      aria-label={onSelect ? label : undefined}
      aria-current={selected ? "true" : undefined}
      onMouseUp={interactive ? () => emitSelect(true) : undefined}
      onClick={
        onSelect
          ? (e) => {
              // Read mode handles selection on mouseup (so text highlights are captured).
              if (interactive && e.detail > 0) return;
              if (mode === "edit") emitSelect(false);
              else emitSelect(true);
            }
          : undefined
      }
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                emitSelect(false);
              }
            }
          : undefined
      }
      style={style}
      className={cn(
        "group/block relative rounded-md outline-none transition-shadow",
        onSelect && "cursor-pointer focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-4",
        mode === "read" && onSelect && "hover:ring-1 hover:ring-border hover:ring-offset-4",
        selected && "ring-2 ring-brand ring-offset-4",
        mode === "edit" && "p-2 -m-2",
        className,
      )}
    >
      {mode === "edit" && chrome}
      {mode === "edit" && chrome === undefined && block.locked && (
        <Badge variant="warning" className="absolute -top-2.5 right-2 z-10" aria-label="Locked block">
          <Lock aria-hidden /> Locked
        </Badge>
      )}
      <div className={cn(leading && "flex items-start gap-2")}>
        {leading}
        <div className="min-w-0 flex-1">{contentOverride ?? <BlockContent block={block} />}</div>
      </div>
    </div>
  );
});
