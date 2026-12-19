"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { FileText } from "lucide-react";
import { chunkLabel, getChunk } from "@/lib/sim/seed";
import { cn } from "@/lib/utils";

/**
 * "p. 7 · 7.3 Usage" chip linking a claim to its source passage. Hover/focus shows the quote.
 * Pass `onClick` to open the passage in context (e.g. scroll the source viewer).
 */
export function EvidenceChip({ chunkId, onClick, className }: { chunkId: string; onClick?: () => void; className?: string }) {
  const chunk = getChunk(chunkId);
  const label = chunkLabel(chunkId);
  return (
    <TooltipPrimitive.Provider delayDuration={150}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>
          <button
            type="button"
            onClick={onClick}
            aria-label={`Source: ${label}`}
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-md border border-lx-line bg-lx-canvas px-1.5 py-0.5 text-[11px] font-medium text-lx-muted transition-colors hover:border-lx-coral hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40",
              chunk?.origin === "author_addendum" && "border-dashed",
              className,
            )}
          >
            <FileText aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="top"
            sideOffset={6}
            collisionPadding={12}
            className="z-[60] max-w-sm rounded-lg border border-lx-line bg-white p-3 text-left shadow-[0_8px_30px_-12px_rgba(30,25,20,0.25)]"
          >
            <div className="mb-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-lx-accent-ink">
              {chunk?.origin === "author_addendum" ? "Author addendum" : "Source passage"} · {label}
            </div>
            <p className="text-[13px] leading-relaxed text-lx-ink">{chunk ? `“${chunk.text}”` : "Passage not found."}</p>
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

/** A wrapping row of evidence chips; renders a muted "No source evidence" when empty. */
export function EvidenceList({ chunkIds, className }: { chunkIds: string[]; className?: string }) {
  if (!chunkIds.length) return <span className={cn("text-xs italic text-lx-muted", className)}>No source evidence</span>;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {chunkIds.map((id) => (
        <EvidenceChip key={id} chunkId={id} />
      ))}
    </span>
  );
}
