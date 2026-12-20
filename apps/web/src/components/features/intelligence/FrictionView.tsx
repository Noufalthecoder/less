"use client";

import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { DemoDataBadge } from "@/components/sim/ui/DemoDataBadge";
import { SeverityPill } from "@/components/sim/ui/Pills";
import { useFindingStatus, useSimHydrated, useSimStore } from "@/lib/sim/store";
import type { FindingStatus, FrictionCategory, FrictionFinding, Severity } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

import { ChunkText } from "./ChunkText";
import { CHUNKS_BY_ID, DOC_LABEL, FRICTION_FINDINGS, ORIGINAL_PAGES, SOURCE_CHUNKS, SOURCE_DOCUMENT, chunksOn, sectionOfChunk } from "./data";
import { FOCUS_RING } from "./DocHeader";
import { CategoryTag, FindingDetail } from "./FindingDetail";
import { FrictionHeat } from "./FrictionHeat";
import { CATEGORY_META, CATEGORY_ORDER, DEFAULT_FILTER, type FrictionFilter, TINT_STYLE, filterFindings, frictionBySection } from "./meta";
import { excerptSpans } from "./segments";
import { Mono } from "./SourceSheet";
import { useMedia } from "./useMedia";

const CHUNK_ORDER = new Map(SOURCE_CHUNKS.map((c, i) => [c.id, i]));
/** Findings in reading order; their 1-based position is the marker number used everywhere. */
const ORDERED = [...FRICTION_FINDINGS].sort((a, b) => {
  const d = (CHUNK_ORDER.get(a.chunkId) ?? 0) - (CHUNK_ORDER.get(b.chunkId) ?? 0);
  if (d) return d;
  const text = CHUNKS_BY_ID[a.chunkId]?.text ?? "";
  return text.indexOf(a.excerpt) - text.indexOf(b.excerpt);
});
const NUMBER = new Map(ORDERED.map((f, i) => [f.id, i + 1]));
const n2 = (id: string) => String(NUMBER.get(id) ?? 0).padStart(2, "0");
const markId = (id: string) => `fr-mark-${id}`;

export function FrictionView({ docId, studioHref }: { docId: string; studioHref: (findingId: string) => string }) {
  const params = useSearchParams();
  const requested = params?.get("finding") ?? null;
  const initial = requested && NUMBER.has(requested) ? requested : null;
  return <Friction key={initial ?? "none"} docId={docId} studioHref={studioHref} initial={initial} />;
}

function Friction({ docId, studioHref, initial }: { docId: string; studioHref: (findingId: string) => string; initial: string | null }) {
  useSimHydrated();
  const statusOf = useFindingStatus();
  const setFindingStatus = useSimStore((s) => s.setFindingStatus);
  const wide = useMedia("(min-width: 1280px)");

  const [filter, setFilter] = useState<FrictionFilter>(DEFAULT_FILTER);
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(initial);
  const listRef = useRef<HTMLDivElement>(null);

  const isAddressed = useCallback((f: FrictionFinding) => statusOf(f.id) !== "open" || f.resolvedInVersion != null, [statusOf]);
  const visible = useMemo(() => filterFindings(ORDERED, filter, isAddressed), [filter, isAddressed]);
  const visibleIds = useMemo(() => new Set(visible.map((f) => f.id)), [visible]);
  const scores = useMemo(() => frictionBySection(visible, sectionOfChunk), [visible]);
  const selectedFinding = selected ? ORDERED.find((f) => f.id === selected) ?? null : null;

  const sections = SOURCE_DOCUMENT.sections.filter((s) => s.id !== "sec_addendum");
  const high = ORDERED.filter((f) => f.severity === 3).length;
  const openCount = ORDERED.filter((f) => !isAddressed(f)).length;
  const fixedInV2 = ORDERED.filter((f) => f.resolvedInVersion != null).length;

  // Bring the selected passage into view (from the list, the heat strip or a deep link).
  useEffect(() => {
    if (!selected) return;
    const el = document.getElementById(markId(selected));
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selected]);

  // Keep the hovered finding visible in the side list without moving the page.
  useEffect(() => {
    if (!hover || !listRef.current) return;
    const item = listRef.current.querySelector<HTMLElement>(`[data-finding="${hover}"]`);
    const box = listRef.current;
    if (!item) return;
    const top = item.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + item.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: "smooth" });
    }
  }, [hover]);

  const select = useCallback((id: string | null) => setSelected(id), []);
  const close = useCallback(() => setSelected(null), []);
  const onStatus = (s: FindingStatus) => selected && setFindingStatus(selected, s);

  const detail = selectedFinding && (
    <FindingDetail
      key={selectedFinding.id}
      docId={docId}
      finding={selectedFinding}
      number={NUMBER.get(selectedFinding.id) ?? 0}
      status={statusOf(selectedFinding.id)}
      studioHref={studioHref(selectedFinding.id)}
      onStatus={onStatus}
      onBack={close}
    />
  );

  return (
    <div>
      {/* Summary */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-lx-ink">Source friction</h2>
            <DemoDataBadge label="Sample analysis" />
          </div>
          <p className="mt-1 max-w-xl text-[13.5px] leading-relaxed text-lx-muted">
            Where readers are likely to slow down, before anyone sees the brochure. Each finding explains why and recommends a treatment.
          </p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            <Stat label="Findings" value={ORDERED.length} />
            <Stat label="High severity" value={high} accent />
            <Stat label="Still open" value={openCount} />
            <Stat label="Fixed in brochure v2" value={fixedInV2} />
          </dl>
        </div>
        <div className="rounded-xl border border-lx-line bg-white p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <Mono>Friction by section</Mono>
            <span className="text-[11px] text-lx-muted">Σ severity of visible findings</span>
          </div>
          <FrictionHeat
            sections={sections}
            scores={scores}
            onPick={(sid) => document.getElementById(`fr-page-${sections.find((s) => s.id === sid)?.page}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
          />
        </div>
      </div>

      {/* Filters */}
      <Filters filter={filter} setFilter={setFilter} />

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Document with inline highlights + margin notes */}
        <div className="min-w-0 space-y-3" aria-label="Source document with friction highlights" role="region">
          <PageRuns
            visibleIds={visibleIds}
            render={(pageNo) => (
              <FrictionPage
                pageNo={pageNo}
                findings={visible.filter((f) => CHUNKS_BY_ID[f.chunkId]?.page === pageNo)}
                hover={hover}
                selected={selected}
                setHover={setHover}
                select={select}
                statusOf={statusOf}
              />
            )}
          />
        </div>

        {/* Rail: findings list or detail (wide screens) */}
        <aside aria-label="Findings" className="hidden xl:block">
          <div className="sticky top-[72px] overflow-hidden rounded-xl border border-lx-line bg-white">
            {wide && detail ? (
              <div className="max-h-[calc(100vh-88px)] overflow-y-auto">{detail}</div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-lx-line px-4 py-2.5">
                  <Mono>
                    {visible.length} of {ORDERED.length} findings
                  </Mono>
                  <Mono>Reading order</Mono>
                </div>
                <div ref={listRef} className="max-h-[calc(100vh-130px)] overflow-y-auto">
                  <FindingsList findings={visible} hover={hover} setHover={setHover} select={select} statusOf={statusOf} />
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Narrow screens: detail as a bottom sheet */}
      {!wide && detail && <BottomSheet onClose={close}>{detail}</BottomSheet>}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <dt className="text-[11.5px] text-lx-muted">{label}</dt>
      <dd className={cn("text-[22px] leading-tight font-semibold tabular-nums", accent ? "text-lx-accent-ink" : "text-lx-ink")}>{value}</dd>
    </div>
  );
}

// ------------------------------------------------------------------ filters

function Filters({ filter, setFilter }: { filter: FrictionFilter; setFilter: (f: FrictionFilter) => void }) {
  const toggleCat = (c: FrictionCategory) =>
    setFilter({ ...filter, categories: filter.categories.includes(c) ? filter.categories.filter((x) => x !== c) : [...filter.categories, c] });
  const counts = useMemo(() => {
    const m = new Map<FrictionCategory, number>();
    for (const f of ORDERED) m.set(f.category, (m.get(f.category) ?? 0) + 1);
    return m;
  }, []);
  return (
    <div className="mt-5 flex flex-col gap-3 border-y border-lx-line py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]" role="group" aria-label="Filter by category">
        <SlidersHorizontal className="size-4 shrink-0 text-lx-muted" aria-hidden />
        {CATEGORY_ORDER.filter((c) => counts.get(c)).map((c) => {
          const on = filter.categories.includes(c);
          const m = CATEGORY_META[c];
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => toggleCat(c)}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors",
                on ? "border-lx-ink bg-white text-lx-ink shadow-[0_0_0_1px_#0a2540]" : "border-lx-line bg-white text-lx-ink/75 hover:border-[#b2dae9]",
                FOCUS_RING,
              )}
            >
              <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: TINT_STYLE[m.tint].dot }} />
              {m.label}
              <span className="text-[10.5px] text-lx-muted tabular-nums">{counts.get(c)}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Minimum severity" className="inline-flex rounded-lg border border-lx-line bg-white p-0.5">
          {(
            [
              [0, "All"],
              [2, "Medium+"],
              [3, "High"],
            ] as [Severity | 0, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={filter.minSeverity === v}
              onClick={() => setFilter({ ...filter, minSeverity: v })}
              className={cn(
                "h-7 rounded-md px-2.5 text-[12px] font-medium transition-colors",
                filter.minSeverity === v ? "bg-lx-ink text-white" : "text-lx-muted hover:text-lx-ink",
                FOCUS_RING,
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-lx-ink/80 select-none">
          <input
            type="checkbox"
            checked={!filter.showResolved}
            onChange={(e) => setFilter({ ...filter, showResolved: !e.target.checked })}
            className="size-4 rounded border-lx-line accent-[#0a2540]"
          />
          Open only
        </label>
        {(filter.categories.length > 0 || filter.minSeverity !== 0 || !filter.showResolved) && (
          <button type="button" onClick={() => setFilter(DEFAULT_FILTER)} className={cn("rounded text-[12px] text-lx-accent-ink underline-offset-2 hover:underline", FOCUS_RING)}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ document

/** Pages with visible findings render in full; runs of pages without any collapse to one line. */
function PageRuns({ visibleIds, render }: { visibleIds: Set<string>; render: (page: number) => ReactNode }) {
  const pagesWith = new Set(FRICTION_FINDINGS.filter((f) => visibleIds.has(f.id)).map((f) => CHUNKS_BY_ID[f.chunkId]?.page));
  const runs: { kind: "page" | "gap"; pages: number[] }[] = [];
  for (const p of ORIGINAL_PAGES) {
    const kind = pagesWith.has(p.number) ? "page" : "gap";
    const last = runs[runs.length - 1];
    if (kind === "gap" && last?.kind === "gap") last.pages.push(p.number);
    else runs.push({ kind, pages: [p.number] });
  }
  return (
    <>
      {runs.map((r) =>
        r.kind === "page" ? (
          <div key={`p${r.pages[0]}`}>{render(r.pages[0]!)}</div>
        ) : (
          <div
            key={`g${r.pages[0]}`}
            id={`fr-gap-${r.pages[0]}`}
            className="flex items-center gap-3 rounded-lg border border-dashed border-lx-line px-4 py-2.5 text-[12px] text-lx-muted"
          >
            {r.pages.map((n) => (
              <span key={n} id={`fr-page-${n}`} className="sr-only" />
            ))}
            <span className="text-[10.5px] tabular-nums">
              p.{r.pages[0]}
              {r.pages.length > 1 ? `–${r.pages[r.pages.length - 1]}` : ""}
            </span>
            <span className="truncate">
              {r.pages.map((n) => ORIGINAL_PAGES.find((p) => p.number === n)?.title).join(" · ")} — no friction found
            </span>
          </div>
        ),
      )}
    </>
  );
}

function FrictionPage({
  pageNo,
  findings,
  hover,
  selected,
  setHover,
  select,
  statusOf,
}: {
  pageNo: number;
  findings: FrictionFinding[];
  hover: string | null;
  selected: string | null;
  setHover: (id: string | null) => void;
  select: (id: string) => void;
  statusOf: (id: string) => FindingStatus;
}) {
  const page = ORIGINAL_PAGES.find((p) => p.number === pageNo)!;
  const chunks = chunksOn(pageNo);
  return (
    <article
      id={`fr-page-${pageNo}`}
      aria-label={`Page ${pageNo}: ${page.title}`}
      className="scroll-mt-20 rounded-[14px] bg-white shadow-[0_0_0_1px_rgba(240,230,210,1),0_24px_48px_-32px_rgba(120,56,20,0.22)]"
    >
      <header className="flex items-center justify-between gap-3 border-b border-lx-line px-5 py-3 sm:px-8">
        <Mono className="truncate text-lx-accent-ink">{DOC_LABEL}</Mono>
        <Mono className="shrink-0">
          p.{pageNo} · {findings.length} finding{findings.length === 1 ? "" : "s"}
        </Mono>
      </header>
      <div className="px-5 pt-5 pb-6 sm:px-8">
        <h3 className="text-[18px] leading-tight font-semibold tracking-[-0.02em] text-lx-ink">
          {pageNo}. {page.title}
        </h3>
        <div className="mt-3 space-y-4">
          {chunks.map((c, i) => {
            const fs = findings.filter((f) => f.chunkId === c.id);
            const showSection = c.section !== chunks[i - 1]?.section && !/^\d+\.\s/.test(c.section);
            return (
              <div key={c.id} className="grid gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_190px]">
                <div className={cn("min-w-0", fs.length === 0 && "opacity-70")}>
                  {showSection && <h4 className="mb-1 text-[12.5px] font-semibold text-lx-ink">{c.section}</h4>}
                  <div className="text-[14px] leading-[1.8] text-lx-ink/85">
                    <ChunkText
                      text={c.text}
                      kind={c.kind}
                      spans={excerptSpans(c.text, fs.map((f) => ({ excerpt: f.excerpt, data: f })))}
                      mark={(t, f, key) => (
                        <FindingMark
                          key={key}
                          text={t}
                          finding={f}
                          active={hover === f.id || selected === f.id}
                          dim={statusOf(f.id) !== "open"}
                          onHover={setHover}
                          onSelect={select}
                        />
                      )}
                    />
                  </div>
                </div>
                {fs.length > 0 && (
                  <ol className="space-y-1.5 border-l border-dashed border-lx-line pl-3 md:pt-0.5" aria-label={`Margin notes for ${c.section}`}>
                    {fs.map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setHover(f.id)}
                          onMouseLeave={() => setHover(null)}
                          onFocus={() => setHover(f.id)}
                          onBlur={() => setHover(null)}
                          onClick={() => select(f.id)}
                          className={cn(
                            "w-full rounded-md p-1.5 text-left transition-colors",
                            hover === f.id || selected === f.id ? "bg-lx-canvas shadow-[0_0_0_1px_rgba(240,230,210,1)]" : "hover:bg-lx-canvas/70",
                            FOCUS_RING,
                          )}
                        >
                          <span className="flex items-center gap-1.5">
                            <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: TINT_STYLE[CATEGORY_META[f.category].tint].dot }} />
                            <span className="text-[10px] tracking-[0.1em] text-lx-ink/70 uppercase">
                              {n2(f.id)} · {CATEGORY_META[f.category].short}
                            </span>
                            <SevDots severity={f.severity} />
                          </span>
                          <span className="mt-0.5 block text-[12px] leading-snug text-lx-muted">{f.title}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}

function SevDots({ severity }: { severity: Severity }) {
  return (
    <span className="ml-auto flex gap-px" role="img" aria-label={`Severity ${severity} of 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={cn("h-2 w-[3px] rounded-[1px]", i <= severity ? (severity === 3 ? "bg-[#D7261E]" : "bg-[#D99A1E]") : "bg-lx-line")} />
      ))}
    </span>
  );
}

function FindingMark({
  text,
  finding,
  active,
  dim,
  onHover,
  onSelect,
}: {
  text: string;
  finding: FrictionFinding;
  active: boolean;
  dim: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const t = TINT_STYLE[CATEGORY_META[finding.category].tint];
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(finding.id);
    }
  };
  return (
    <mark
      id={markId(finding.id)}
      role="button"
      tabIndex={0}
      aria-label={`Finding ${n2(finding.id)}: ${finding.title}`}
      onMouseEnter={() => onHover(finding.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(finding.id)}
      onBlur={() => onHover(null)}
      onClick={() => onSelect(finding.id)}
      onKeyDown={onKey}
      className={cn(
        "cursor-pointer scroll-mt-24 rounded-[4px] px-0.5 py-px text-lx-ink transition-[background-color,box-shadow] duration-200 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]",
        "focus-visible:outline-none",
        active && "shadow-[0_0_0_1.5px_rgba(10,37,64,0.55)]",
        dim && !active && "opacity-60",
      )}
      style={{ backgroundColor: active ? t.markActive : t.mark }}
    >
      {text}
      {finding.excerpt.trimEnd().endsWith(text.trimEnd()) && <sup className="ml-0.5 text-[9px] font-semibold text-lx-accent-ink">{n2(finding.id)}</sup>}
    </mark>
  );
}

function FindingsList({
  findings,
  hover,
  setHover,
  select,
  statusOf,
}: {
  findings: FrictionFinding[];
  hover: string | null;
  setHover: (id: string | null) => void;
  select: (id: string) => void;
  statusOf: (id: string) => FindingStatus;
}) {
  if (findings.length === 0) {
    return <p className="px-4 py-8 text-center text-[12.5px] text-lx-muted">No findings match these filters.</p>;
  }
  return (
    <ul className="divide-y divide-lx-line" data-testid="findings-list">
      {findings.map((f) => {
        const st = statusOf(f.id);
        const c = CHUNKS_BY_ID[f.chunkId];
        return (
          <li key={f.id} data-finding={f.id}>
            <button
              type="button"
              onMouseEnter={() => setHover(f.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(f.id)}
              onBlur={() => setHover(null)}
              onClick={() => select(f.id)}
              className={cn("block w-full px-4 py-3 text-left transition-colors", hover === f.id ? "bg-lx-canvas" : "hover:bg-lx-canvas/60", FOCUS_RING, "focus-visible:ring-inset")}
            >
              <span className="flex items-center gap-2">
                <span className="text-[10.5px] text-lx-accent-ink tabular-nums">{n2(f.id)}</span>
                <CategoryTag category={f.category} className="px-1.5 text-[10.5px]" />
                <span className="ml-auto">
                  <SeverityPill severity={f.severity} className="text-[10.5px]" />
                </span>
              </span>
              <span className="mt-1.5 block text-[13px] leading-snug font-medium text-lx-ink">{f.title}</span>
              <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-lx-muted">
                <span className="truncate">
                  p.{c?.page} · {c?.section}
                </span>
                {st !== "open" ? (
                  <span className="shrink-0">{st === "resolved" ? "Resolved" : "Dismissed"}</span>
                ) : f.resolvedInVersion ? (
                  <span className="shrink-0 text-emerald-800">Fixed in v{f.resolvedInVersion}</span>
                ) : f.suggestedRewrite ? (
                  <span className="shrink-0 text-lx-ink/70">Rewrite ready</span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function BottomSheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  useEffect(() => {
    if (!mounted) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [onClose, mounted]);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end xl:hidden">
      <button type="button" aria-label="Close finding" className="absolute inset-0 bg-lx-ink/25" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="finding-title"
        tabIndex={-1}
        className="relative max-h-[82vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-[0_-12px_40px_-12px_rgba(60,30,10,0.3)] outline-none"
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-lx-line" />
        {children}
      </div>
    </div>,
    document.body,
  );
}
