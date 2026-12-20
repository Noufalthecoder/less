"use client";

import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, Coins, FileCheck2, Highlighter, ListChecks } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { fmtDate, fmtDateTime } from "@/lib/sim/constants";
import type { SourceChunk, SourceDocument } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { ChunkText } from "./ChunkText";
import { CHUNKS_BY_ID, DOC_LABEL, SOURCE_CHUNKS, SOURCE_DOCUMENT } from "./data";
import { BTN_PRIMARY, BTN_SECONDARY, FOCUS_RING } from "./DocHeader";
import { extractCommitments, factsInChunks } from "./extraction";
import { FactLegend, FactMark } from "./FactMark";
import { IngestionStages } from "./IngestionStages";
import { factSpans } from "./segments";
import { Mono, SourceSheet, chunkDomId } from "./SourceSheet";

/** The source a document overview shows (SRM Hospitals seed by default; ZenoHosp passes its own). */
export interface DocSource {
  doc: SourceDocument;
  chunks: SourceChunk[];
  byId: Record<string, SourceChunk>;
  label: string;
  /** Sections changed by a fetched update: "new" section or "updated" with new passages. */
  marks?: Record<string, "new" | "updated">;
  /** Passages added by that update (marked "New" in the viewer). */
  newChunkIds?: Set<string>;
  /** Shown above the overview (e.g. the update summary). */
  banner?: ReactNode;
}

const NORTHWIND: DocSource = { doc: SOURCE_DOCUMENT, chunks: SOURCE_CHUNKS, byId: CHUNKS_BY_ID, label: DOC_LABEL };

/** Document overview: outline · paged source viewer · extraction summary. */
export function DocumentOverview({ studioHref, source = NORTHWIND, generate }: { studioHref?: string; source?: DocSource; generate?: ReactNode }) {
  const params = useSearchParams();
  const requested = params?.get("chunk") ?? null;
  const initialChunk = requested && source.byId[requested] ? requested : null;
  // Remount the viewer when the requested passage changes (deep links from Furrow AI Analysis).
  return <Overview key={initialChunk ?? "start"} studioHref={studioHref} generate={generate} src={source} initialChunk={initialChunk} />;
}

function Overview({ studioHref, generate, src, initialChunk }: { studioHref?: string; generate?: ReactNode; src: DocSource; initialChunk: string | null }) {
  const { doc: sdoc, byId, label: docLabel } = src;
  const allPages = sdoc.pages;
  const [page, setPage] = useState<number>(initialChunk ? byId[initialChunk]!.page : 1);
  const [active, setActive] = useState<string | null>(initialChunk);
  const [figures, setFigures] = useState(true);

  const pageMeta = allPages.find((p) => p.number === page) ?? allPages[0]!;
  const chunks = useMemo(() => src.chunks.filter((c) => c.page === page), [src, page]);
  const lastPage = allPages[allPages.length - 1]!.number;

  useEffect(() => {
    if (!active) return;
    const el = document.getElementById(chunkDomId(active));
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
    const t = window.setTimeout(() => setActive((a) => (a === active ? null : a)), 2600);
    return () => window.clearTimeout(t);
  }, [active, page]);

  const goToChunk = (id: string) => {
    const c = byId[id];
    if (!c) return;
    setPage(c.page);
    setActive(id);
  };

  const marks = src.marks ?? {};
  const newPages = new Set(src.chunks.filter((c) => src.newChunkIds?.has(c.id)).map((c) => c.page));

  return (
    <>
    {src.banner}
    <div className="grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_300px]">
      {/* Outline */}
      <aside aria-label="Document outline" className="lg:sticky lg:top-[72px] lg:self-start">
        <Mono>Outline</Mono>
        <label className="mt-3 block lg:hidden">
          <span className="sr-only">Go to section</span>
          <select
            value={page}
            onChange={(e) => setPage(Number(e.target.value))}
            className={cn("h-10 w-full rounded-lg border border-lx-line bg-white px-3 text-[13.5px] text-lx-ink", FOCUS_RING)}
          >
            {sdoc.sections.map((s) => (
              <option key={s.id} value={s.page}>
                {s.number}. {s.title} — p.{s.page}{marks[s.id] ? " · New" : ""}
              </option>
            ))}
          </select>
        </label>
        <ol className="mt-3 hidden space-y-0.5 lg:block">
          {sdoc.sections.map((s) => {
            const on = s.page === page;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setPage(s.page)}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-[13px] leading-snug transition-colors",
                    on ? "bg-white text-lx-ink shadow-[0_0_0_1px_rgba(240,230,210,1)]" : "text-lx-muted hover:bg-white/70 hover:text-lx-ink",
                    FOCUS_RING,
                  )}
                >
                  <span className={cn("w-4 shrink-0 text-[10.5px]", on ? "text-lx-accent-ink" : "text-lx-muted/80")}>{s.number}</span>
                  <span className="min-w-0 flex-1">
                    {marks[s.id] && <NewMark kind={marks[s.id]!} />}
                    {s.title}
                  </span>
                  <span className="text-[10px] text-lx-muted/70">{s.page}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </aside>

      {/* Viewer */}
      <section aria-label="Source document viewer" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Page navigation">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              aria-label="Previous page"
              className={cn(BTN_SECONDARY, "size-9 justify-center px-0")}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span className="min-w-[88px] text-center text-[12px] text-lx-ink/80 tabular-nums" aria-live="polite">
              {page <= sdoc.pageCount ? `Page ${page} / ${sdoc.pageCount}` : "Addendum"}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              disabled={page >= lastPage}
              aria-label="Next page"
              className={cn(BTN_SECONDARY, "size-9 justify-center px-0")}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {figures && <span className="hidden sm:block"><FactLegend /></span>}
            <button
              type="button"
              aria-pressed={figures}
              onClick={() => setFigures((f) => !f)}
              className={cn(BTN_SECONDARY, "h-8 px-2.5 text-[12px]", figures && "bg-lx-cream/60")}
            >
              <Highlighter className="size-3.5" aria-hidden /> Exact figures
            </button>
          </div>
        </div>

        <SourceSheet
          page={pageMeta}
          chunks={chunks}
          docLabel={docLabel}
          pageCount={sdoc.pageCount}
          addendum={page > sdoc.pageCount}
          activeChunkId={active}
          renderBody={(c) => {
            const body = (
              <ChunkText
                text={c.text}
                kind={c.kind}
                spans={figures ? factSpans(c.text) : []}
                mark={(t, kind, key) => <FactMark key={key} text={t} kind={kind} />}
              />
            );
            if (!src.newChunkIds?.has(c.id)) return body;
            return (
              <div className="-mx-2 rounded-lg border-l-2 border-lx-accent bg-[#F3F4F8] px-2 py-1.5" data-new-chunk>
                <span className="mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.06em] text-lx-accent-ink uppercase">
                  <span className="size-1.5 rounded-full bg-lx-accent" aria-hidden /> New · product update
                </span>
                {body}
              </div>
            );
          }}
        />
        {page > sdoc.pageCount && (
          <p className="mt-3 text-[12.5px] text-lx-muted">
            Added by the author on {fmtDate("2026-12-08")} to answer reader questions. Furrow AI Analysis covers the original 12 pages.
          </p>
        )}

        {/* thumbnail strip */}
        <ol className="mt-4 flex flex-wrap gap-1.5" aria-label="Pages">
          {allPages.map((p) => (
            <li key={p.number}>
              <button
                type="button"
                onClick={() => setPage(p.number)}
                aria-label={`Page ${p.number}: ${p.title}${newPages.has(p.number) ? " (new content)" : ""}`}
                aria-current={p.number === page ? "page" : undefined}
                className={cn(
                  "relative flex h-11 w-9 flex-col items-center justify-end rounded-[5px] border bg-white pb-1 text-[10px] transition-colors",
                  p.number === page ? "border-lx-accent text-lx-accent-ink" : "border-lx-line text-lx-muted hover:border-[#c3c8d9]",
                  FOCUS_RING,
                )}
              >
                {newPages.has(p.number) && <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-lx-accent" />}
                {p.number > sdoc.pageCount ? "A" : p.number}
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* Extraction summary */}
      <ExtractionSummary src={src} studioHref={studioHref} generate={generate} onJump={goToChunk} />
    </div>
    </>
  );
}

/** The marker on top of a changed section in the outline. */
function NewMark({ kind }: { kind: "new" | "updated" }) {
  return (
    <span
      title={kind === "new" ? "New section" : "New passages in this section"}
      className={cn(
        "mb-0.5 flex w-fit items-center rounded-full px-1.5 text-[9.5px] leading-[16px] font-semibold tracking-[0.04em] uppercase",
        kind === "new" ? "bg-lx-accent text-white" : "bg-[#E7E9F0] text-lx-accent-ink",
      )}
    >
      New
    </span>
  );
}

function ExtractionSummary({
  src,
  studioHref,
  generate,
  onJump,
}: {
  src: DocSource;
  studioHref?: string;
  generate?: ReactNode;
  onJump: (chunkId: string) => void;
}) {
  const ORIGINAL_CHUNKS = useMemo(() => src.chunks.filter((c) => c.origin === "source"), [src]);
  const facts = useMemo(() => factsInChunks(ORIGINAL_CHUNKS), [ORIGINAL_CHUNKS]);
  const commitments = useMemo(() => extractCommitments(ORIGINAL_CHUNKS, 6), [ORIGINAL_CHUNKS]);
  const money = facts.filter((f) => f.kind === "money");
  const dates = facts.filter((f) => f.kind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(f.normalized));
  const entities = new Set(ORIGINAL_CHUNKS.flatMap((c) => c.entities ?? []));
  const doc = src.doc;

  return (
    <aside aria-label="Extraction summary" className="space-y-4 lg:col-span-2 xl:col-span-1 xl:sticky xl:top-[72px] xl:self-start">
      <div className="rounded-xl border border-lx-line bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <Mono>Understood as</Mono>
          <span className="inline-flex items-center gap-1 text-[11.5px] text-[#1F6B3A]">
            <FileCheck2 className="size-3.5" aria-hidden /> Analysed {fmtDateTime(doc.analysedAt ?? doc.uploadedAt)}
          </span>
        </div>
        <p className="mt-2 text-[15px] font-semibold text-lx-ink">{doc.detectedType}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-lx-muted">{doc.summary}</p>
        <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-lx-line pt-3 text-center">
          {[
            ["Pages", doc.pageCount],
            ["Sections", doc.sections.filter((s) => !s.id.includes("addendum")).length],
            ["Passages", ORIGINAL_CHUNKS.length],
            ["Entities", entities.size],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[10.5px] text-lx-muted">{k}</dt>
              <dd className="text-[17px] font-semibold text-lx-ink tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {generate ??
          (studioHref && (
            <Link href={studioHref} className={cn(BTN_PRIMARY, "mt-4 w-full justify-center")}>
              Generate brochure <ArrowRight className="size-4" aria-hidden />
            </Link>
          ))}
      </div>

      <div className="rounded-xl border border-lx-line bg-white p-4">
        <Mono>Key facts · exact values</Mono>
        <ul className="mt-3 divide-y divide-lx-line">
          {doc.keyFacts.map((f) => (
            <li key={f.label}>
              <button
                type="button"
                onClick={() => onJump(f.chunkId)}
                className={cn("flex w-full items-baseline justify-between gap-3 py-2 text-left", FOCUS_RING, "rounded-sm")}
              >
                <span className="text-[12.5px] text-lx-muted">{f.label}</span>
                <span className="text-right text-[13px] font-medium text-lx-ink tabular-nums">{f.value}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {money.length + dates.length + commitments.length > 0 && (
      <div className="rounded-xl border border-lx-line bg-white p-4">
        <ExtractGroup icon={Coins} label="Amounts" count={money.length}>
          <ul className="flex flex-wrap gap-1.5 text-[12.5px]">
            {money.map((f) => (
              <li key={f.raw}>
                <button type="button" onClick={() => onJump(f.chunkId)} className={cn("rounded-[5px]", FOCUS_RING)} title={`p.${f.page}`}>
                  <FactMark text={f.raw} kind="money" />
                </button>
              </li>
            ))}
          </ul>
        </ExtractGroup>
        <ExtractGroup icon={CalendarClock} label="Dates" count={dates.length}>
          <ul className="flex flex-wrap gap-1.5 text-[12.5px]">
            {dates.map((f) => (
              <li key={f.raw}>
                <button type="button" onClick={() => onJump(f.chunkId)} className={cn("rounded-[5px]", FOCUS_RING)} title={`p.${f.page}`}>
                  <FactMark text={f.raw} kind="date" />
                </button>
              </li>
            ))}
          </ul>
        </ExtractGroup>
        <ExtractGroup icon={ListChecks} label="Commitments & targets" count={commitments.length} last>
          <ul className="space-y-2">
            {commitments.map((c) => (
              <li key={c.sentence}>
                <button
                  type="button"
                  onClick={() => onJump(c.chunkId)}
                  className={cn("group block w-full rounded-md text-left", FOCUS_RING)}
                >
                  <span className="line-clamp-2 text-[12.5px] leading-snug text-lx-ink/85 group-hover:text-lx-ink">
                    <ChunkText text={c.sentence} kind="paragraph" spans={factSpans(c.sentence)} mark={(t, k, key) => <FactMark key={key} text={t} kind={k} />} />
                  </span>
                  <span className="mt-0.5 block text-[10px] text-lx-muted">p.{c.page} · {c.section}</span>
                </button>
              </li>
            ))}
          </ul>
        </ExtractGroup>
      </div>
      )}

      <div className="rounded-xl border border-lx-line bg-white p-4">
        <Mono>Ingestion</Mono>
        <div className="mt-3">
          <IngestionStages state="complete" compact />
        </div>
        <p className="mt-3 text-[11.5px] leading-snug text-lx-muted">
          Section boundaries, table structure and page references are kept, so every generated claim can cite its source.
        </p>
      </div>
    </aside>
  );
}

function ExtractGroup({
  icon: Icon,
  label,
  count,
  children,
  last,
}: {
  icon: typeof Coins;
  label: string;
  count: number;
  children: ReactNode;
  last?: boolean;
}) {
  if (count === 0) return null;
  return (
    <div className={cn(!last && "mb-4 border-b border-lx-line pb-4")}>
      <div className="mb-2 flex items-center gap-2">
        <Icon className="size-3.5 text-lx-muted" aria-hidden />
        <span className="text-[12.5px] font-medium text-lx-ink">{label}</span>
        <span className="text-[10.5px] text-lx-muted tabular-nums">{count}</span>
      </div>
      {children}
    </div>
  );
}
