"use client";

import { AlertTriangle, FileText, Link2, Plus, Search, Unlink } from "lucide-react";
import * as React from "react";
import { SOURCE_CHUNKS, SOURCE_DOCUMENT } from "@/lib/sim/seed";
import type { SourceChunk } from "@/lib/sim/types";
import type { Block } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ALL_CHUNKS_BY_ID } from "./lib/brochure-meta";
import { Btn, SectionLabel } from "./ui";

/** Headings and images don't make claims; everything else should cite the source. */
export function needsEvidence(block: Block): boolean {
  return block.type !== "heading" && block.type !== "image";
}

export function isUnsupported(block: Block): boolean {
  return needsEvidence(block) && block.source_chunk_ids.filter((id) => ALL_CHUNKS_BY_ID[id]).length === 0;
}

export function EvidencePanel({
  block,
  onChange,
  readOnly,
  sourceChunks = SOURCE_CHUNKS,
  sourceFilename = SOURCE_DOCUMENT.filename,
}: {
  block: Block;
  onChange: (chunkIds: string[]) => void;
  readOnly?: boolean;
  /** Passages the author can link (defaults to the SRM Hospitals proposal). */
  sourceChunks?: SourceChunk[];
  sourceFilename?: string;
}) {
  const [picking, setPicking] = React.useState(false);
  const [q, setQ] = React.useState("");
  const chunks = block.source_chunk_ids.map((id) => ALL_CHUNKS_BY_ID[id]).filter((c) => c !== undefined);
  const unsupported = isUnsupported(block);

  const results = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return sourceChunks.filter((c) => !block.source_chunk_ids.includes(c.id))
      .filter((c) => !needle || c.text.toLowerCase().includes(needle) || c.section.toLowerCase().includes(needle))
      .slice(0, 8);
  }, [q, block.source_chunk_ids, sourceChunks]);

  return (
    <div className="space-y-4 p-4">
      <div>
        <h2 className="text-[14px] font-semibold text-lx-ink">Evidence</h2>
        <p className="mt-1 text-[12.5px] leading-5 text-lx-muted">
          Source passages this block relies on, from <span className="text-lx-ink">{sourceFilename}</span>.
        </p>
      </div>

      {unsupported && (
        <div role="status" className="flex items-start gap-2 rounded-md border border-[#f5c2b8] bg-[#fff7f5] px-3 py-2.5 text-[12.5px] leading-5 text-[#7a2410]">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Unsupported claim</p>
            <p>No source passage backs this block. Link evidence, or mark it as a recommendation before publishing.</p>
          </div>
        </div>
      )}
      {!needsEvidence(block) && chunks.length === 0 && (
        <p className="text-[12.5px] text-lx-muted">Headings and images don&apos;t need evidence.</p>
      )}

      {chunks.length > 0 && (
        <ol className="space-y-2.5">
          {chunks.map((c) => (
            <li key={c.id} className="rounded-md border border-lx-line bg-white">
              <div className="flex items-center gap-2 border-b border-lx-line px-3 py-1.5">
                <FileText className="size-3.5 text-lx-muted" aria-hidden />
                <p className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-lx-ink">
                  p.{c.page} · {c.section}
                </p>
                {c.origin === "author_addendum" && (
                  <span className="rounded-full bg-lx-butter/60 px-1.5 text-[10.5px] font-medium text-[#7A4A06]">Addendum</span>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => onChange(block.source_chunk_ids.filter((x) => x !== c.id))}
                    className="rounded p-0.5 text-lx-muted hover:bg-lx-cream hover:text-lx-ink"
                    aria-label={`Unlink ${c.section}`}
                    title="Unlink"
                  >
                    <Unlink className="size-3.5" aria-hidden />
                  </button>
                )}
              </div>
              <blockquote className="border-l-2 border-lx-coral/70 mx-3 my-2 pl-2.5 text-[12.5px] leading-5 text-lx-ink/90">“{c.text}”</blockquote>
              <p className="px-3 pb-2 font-mono text-[10.5px] text-lx-muted">{c.id}</p>
            </li>
          ))}
        </ol>
      )}

      {!readOnly && needsEvidence(block) && (
        <div>
          {!picking ? (
            <Btn variant="outline" size="sm" onClick={() => setPicking(true)}>
              <Link2 aria-hidden /> Link a source passage
            </Btn>
          ) : (
            <div className="space-y-2 rounded-md border border-lx-line bg-white p-2">
              <SectionLabel className="px-1">Link a source passage</SectionLabel>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-lx-muted" aria-hidden />
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search the source…"
                  aria-label="Search source passages"
                  className="h-8 w-full rounded-md border border-lx-line bg-lx-canvas/60 pl-7 pr-2 text-[12.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
                />
              </div>
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {results.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange([...block.source_chunk_ids, c.id]);
                        setPicking(false);
                        setQ("");
                      }}
                      className={cn("flex w-full gap-2 rounded px-2 py-1.5 text-left hover:bg-lx-cream/60")}
                    >
                      <Plus className="mt-0.5 size-3.5 shrink-0 text-lx-muted" aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-[11.5px] font-medium text-lx-ink">
                          p.{c.page} · {c.section}
                        </span>
                        <span className="line-clamp-2 text-[11.5px] leading-4 text-lx-muted">{c.text}</span>
                      </span>
                    </button>
                  </li>
                ))}
                {results.length === 0 && <li className="px-2 py-1.5 text-[12px] text-lx-muted">No matching passages.</li>}
              </ul>
              <Btn variant="ghost" size="sm" onClick={() => setPicking(false)}>
                Cancel
              </Btn>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
