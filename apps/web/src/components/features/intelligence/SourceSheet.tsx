import type { ReactNode } from "react";

import type { SourceChunk, SourcePage } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

export const chunkDomId = (chunkId: string) => `src-${chunkId}`;

/** Tiny uppercase mono label — the product's "margin note" voice (matches the landing). */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("text-[10.5px] leading-none font-medium tracking-[0.08em] text-lx-muted uppercase", className)}>
      {children}
    </span>
  );
}

/**
 * One page of the source document as a sheet of paper. Chunk bodies are supplied by the
 * caller (plain, number-highlighted or friction-highlighted). Section labels are printed
 * whenever the section changes, the way the original proposal is laid out.
 */
export function SourceSheet({
  page,
  chunks,
  docLabel,
  renderBody,
  activeChunkId,
  addendum,
  pageCount,
  className,
}: {
  page: SourcePage;
  chunks: SourceChunk[];
  docLabel: string;
  renderBody: (chunk: SourceChunk) => ReactNode;
  activeChunkId?: string | null;
  addendum?: boolean;
  pageCount: number;
  className?: string;
}) {
  return (
    <article
      aria-label={`Source page ${page.number}: ${page.title}`}
      className={cn(
        "relative rounded-[14px] bg-white px-5 py-7 shadow-[0_0_0_1px_rgba(240,230,210,1),0_24px_48px_-32px_rgba(120,56,20,0.22)] sm:px-10 sm:py-10",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b border-lx-line pb-3">
        <Mono className="truncate text-lx-accent-ink">{docLabel}</Mono>
        <Mono className="shrink-0">{addendum ? "Addendum · p.13" : `p.${page.number}`}</Mono>
      </header>
      <h3 className="mt-6 text-[19px] leading-tight font-semibold tracking-[-0.02em] text-lx-ink sm:text-[21px]">
        {addendum ? page.title : `${page.number}. ${page.title}`}
      </h3>
      <div className="mt-4 space-y-4">
        {chunks.map((c, i) => {
          const showSection = c.section !== chunks[i - 1]?.section && !/^\d+\.\s/.test(c.section);
          return (
            <section
              key={c.id}
              id={chunkDomId(c.id)}
              data-chunk={c.id}
              tabIndex={-1}
              aria-label={`${c.section}, page ${c.page}`}
              className={cn(
                "scroll-mt-28 rounded-lg transition-[background-color,box-shadow] duration-500 outline-none",
                activeChunkId === c.id && "bg-lx-cream/70 shadow-[0_0_0_6px_rgba(255,244,217,0.7)]",
              )}
            >
              {showSection && <h4 className="mb-1.5 text-[13px] font-semibold text-lx-ink">{c.section}</h4>}
              <div className="text-[14.5px] leading-[1.75] text-lx-ink/85">{renderBody(c)}</div>
            </section>
          );
        })}
      </div>
      <footer className="mt-8 flex items-center justify-between">
        <Mono className="text-lx-muted/80">{chunks.length} passages</Mono>
        <Mono className="text-lx-muted/80">{addendum ? "Author addendum" : `${page.number} / ${pageCount}`}</Mono>
      </footer>
    </article>
  );
}
