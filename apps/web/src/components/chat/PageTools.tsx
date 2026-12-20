"use client";

import { ArrowRightLeft, FileText, Maximize2, Sparkles, X } from "lucide-react";
import * as React from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { cn } from "@/lib/utils";

import type { Comparison, Figure, FigureKind, PageInsights } from "./page-insights";

const KIND_LABEL: Record<FigureKind, string> = { money: "Amount", percent: "Share", duration: "Time", count: "Number" };
const BLOCK_LABEL: Record<string, string> = { heading: "Headings", text: "Text", list: "Lists", table: "Tables", image: "Images", callout: "Callouts", metric: "Metrics", chart: "Charts" };
const SEGMENT = ["#0f9ab3", "#3cc6d9", "#0b7d93", "#8fd9e4", "#5b6b8c", "#c9d2e3", "#e0795a", "#f2b8a2"];

function FigureTile({ f, large = false }: { f: Figure; large?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg border border-lx-line bg-white px-3 py-2">
      <p className="text-[10px] font-medium tracking-wider text-lx-muted uppercase">{KIND_LABEL[f.kind]}</p>
      <p className={cn("truncate font-semibold text-lx-ink tabular-nums", large ? "text-xl" : "text-base")}>{f.text}</p>
      <p className={cn("text-lx-muted", large ? "line-clamp-2 text-xs" : "truncate text-[11px]")} title={f.label}>
        {f.label}
      </p>
    </div>
  );
}

function PercentBars({ figures }: { figures: Figure[] }) {
  const pct = figures.filter((f) => f.kind === "percent" && f.value <= 100);
  if (!pct.length) return null;
  return (
    <ul className="space-y-1.5">
      {pct.map((f) => (
        <li key={f.text + f.label} className="text-[11.5px]">
          <div className="flex justify-between gap-2 text-lx-muted">
            <span className="truncate">{f.label}</span>
            <span className="font-medium text-lx-ink tabular-nums">{f.text}</span>
          </div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-lx-line/60">
            <div className="h-full rounded-full bg-lx-accent" style={{ width: `${Math.max(2, f.value)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function StructureBar({ insights }: { insights: PageInsights }) {
  const total = insights.structure.reduce((n, s) => n + s.count, 0) || 1;
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label={insights.structure.map((s) => `${s.count} ${BLOCK_LABEL[s.type] ?? s.type}`).join(", ")}>
        {insights.structure.map((s, i) => (
          <span key={s.type} style={{ width: `${(s.count / total) * 100}%`, background: SEGMENT[i % SEGMENT.length] }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-lx-muted">
        {insights.structure.map((s, i) => (
          <li key={s.type} className="inline-flex items-center gap-1">
            <span className="size-2 rounded-sm" style={{ background: SEGMENT[i % SEGMENT.length] }} aria-hidden />
            {BLOCK_LABEL[s.type] ?? s.type} · {s.count}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** In-chat card for "Visualise": the page's key figures at a glance, with a button to open the full view. */
export function VisualiseCard({ insights, onOpen }: { insights: PageInsights; onOpen?: () => void }) {
  const top = insights.figures.slice(0, 4);
  return (
    <article className="space-y-3 rounded-xl border border-lx-line bg-white p-3" aria-label={`Visualisation of ${insights.title}`}>
      <header className="flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-md bg-lx-accent/10 text-lx-accent-ink">
          <Sparkles className="size-3.5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-lx-ink">{insights.title}</p>
        <span className="text-[11px] text-lx-muted">{insights.figures.length} figures</span>
      </header>
      {top.length ? (
        <div className="grid grid-cols-2 gap-2">
          {top.map((f) => (
            <FigureTile key={f.text + f.label} f={f} />
          ))}
        </div>
      ) : (
        <p className="text-xs text-lx-muted">No figures on this page. Here is how it is built.</p>
      )}
      <PercentBars figures={insights.figures.slice(0, 8)} />
      <StructureBar insights={insights} />
      {onOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-lx-line bg-lx-canvas px-3 py-2 text-[12.5px] font-medium text-lx-ink hover:border-lx-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
        >
          <Maximize2 className="size-3.5" aria-hidden /> Open full view
        </button>
      )}
    </article>
  );
}

function FigureList({ title, items, tone }: { title: string; items: Figure[]; tone: "ok" | "page" | "file" }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1 text-[10px] font-medium tracking-wider text-lx-muted uppercase">
        {title} · {items.length}
      </p>
      <ul className="flex flex-wrap gap-1">
        {items.slice(0, 8).map((f) => (
          <li
            key={f.text + f.label}
            title={f.label}
            className={cn(
              "rounded-full px-2 py-0.5 text-[11.5px] tabular-nums",
              tone === "ok" ? "bg-emerald-50 text-emerald-800" : tone === "page" ? "bg-lx-accent/10 text-lx-accent-ink" : "bg-[#fdeee8] text-[#9c3a1a]",
            )}
          >
            {f.text}
          </li>
        ))}
        {items.length > 8 && <li className="px-1 text-[11px] text-lx-muted">+{items.length - 8} more</li>}
      </ul>
    </div>
  );
}

/** In-chat card for "Compare": figures and key terms of this page against the uploaded file. */
export function CompareCard({ cmp }: { cmp: Comparison }) {
  const terms = cmp.termsCovered.length + cmp.termsMissing.length || 1;
  const coverage = Math.round((cmp.termsCovered.length / terms) * 100);
  return (
    <article className="space-y-3 rounded-xl border border-lx-line bg-white p-3" aria-label={`Comparison with ${cmp.fileName}`}>
      <header className="flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-md bg-lx-accent/10 text-lx-accent-ink">
          <ArrowRightLeft className="size-3.5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-lx-ink">
          {cmp.pageTitle} <span className="font-normal text-lx-muted">vs</span> {cmp.fileName}
        </p>
      </header>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Match", cmp.shared.length],
          ["Differ", cmp.differ.length],
          ["Topics covered", `${coverage}%`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-lx-canvas px-2 py-1.5">
            <p className="text-base font-semibold text-lx-ink tabular-nums">{v}</p>
            <p className="text-[10.5px] text-lx-muted">{l}</p>
          </div>
        ))}
      </div>
      {cmp.differ.length > 0 && (
        <div>
          <p className="mb-1 text-[10px] font-medium tracking-wider text-lx-muted uppercase">Different values</p>
          <ul className="space-y-1">
            {cmp.differ.slice(0, 5).map((d) => (
              <li key={d.page.text + d.file.text} className="flex items-center gap-2 text-[12px]">
                <span className="min-w-0 flex-1 truncate text-lx-muted" title={d.page.label}>
                  {d.page.label}
                </span>
                <span className="font-medium text-lx-accent-ink tabular-nums">{d.page.text}</span>
                <span className="text-lx-muted">→</span>
                <span className="font-medium text-[#9c3a1a] tabular-nums">{d.file.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <FigureList title="In both" items={cmp.shared} tone="ok" />
      <FigureList title="Only on this page" items={cmp.onlyPage} tone="page" />
      <FigureList title="Only in your file" items={cmp.onlyFile} tone="file" />
      {cmp.termsMissing.length > 0 && (
        <p className="text-[11.5px] leading-5 text-lx-muted">
          Your file doesn’t mention: <span className="text-lx-ink">{cmp.termsMissing.slice(0, 6).join(", ")}</span>
        </p>
      )}
      <p className="flex items-center gap-1 text-[10.5px] text-lx-muted">
        <FileText className="size-3" aria-hidden /> Compared in your browser. The file is not uploaded or stored.
      </p>
    </article>
  );
}

function SeriesChart({ title, data, unit }: { title: string; data: { label: string; value: number }[]; unit?: string }) {
  return (
    <section className="rounded-xl border border-lx-line bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-lx-ink">{title}</h3>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3e7ef" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5b6b8c" }} interval={0} tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)} />
            <YAxis tick={{ fontSize: 11, fill: "#5b6b8c" }} width={48} />
            <Tooltip formatter={(v) => [`${v}${unit ?? ""}`, title]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Bar dataKey="value" fill="#0f9ab3" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

/** The full visualisation, opened from the chat like an artifact: takes most of the screen beside the chat. */
export function VisualPanel({ insights, onClose }: { insights: PageInsights; onClose: () => void }) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pct = insights.figures.filter((f) => f.kind === "percent" && f.value <= 100);
  const durations = insights.figures.filter((f) => f.kind === "duration");
  const money = insights.figures.filter((f) => f.kind === "money");
  const short = (f: Figure) => (f.label.length > 22 ? `${f.label.slice(0, 21)}…` : f.label);

  return (
    <section className="flex h-full min-h-0 flex-col bg-lx-canvas" aria-label={`Visualisation: ${insights.title}`} data-testid="visual-panel">
      <header className="flex items-center gap-3 border-b border-lx-line bg-white px-5 py-3">
        <span className="grid size-8 place-items-center rounded-lg bg-lx-accent/10 text-lx-accent-ink">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-lx-ink">{insights.title}</h2>
          <p className="text-xs text-lx-muted">
            {insights.figures.length} figures · {insights.words} words · built from this page only
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close visualisation"
          className="rounded-md p-1.5 text-lx-muted hover:bg-lx-canvas hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        {insights.figures.length > 0 && (
          <section>
            <h3 className="mb-2 text-[11px] font-medium tracking-wider text-lx-muted uppercase">Key figures</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {insights.figures.map((f) => (
                <FigureTile key={f.text + f.label} f={f} large />
              ))}
            </div>
          </section>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          {insights.charts.map((c) => (
            <SeriesChart key={c.title} title={c.title} data={c.data} />
          ))}
          {insights.tables.map((t) => (
            <SeriesChart key={t.title + t.column} title={`${t.title} · ${t.column}`} data={t.series} />
          ))}
          {pct.length >= 2 && <SeriesChart title="Shares on this page" unit="%" data={pct.map((f) => ({ label: short(f), value: f.value }))} />}
          {durations.length >= 2 && <SeriesChart title="Timeline (days)" data={durations.map((f) => ({ label: `${f.text}`, value: Math.round(f.value) }))} />}
          {money.length >= 2 && <SeriesChart title="Amounts" data={money.map((f) => ({ label: short(f), value: f.value }))} />}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-lx-line bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-lx-ink">How the page is built</h3>
            <StructureBar insights={insights} />
          </section>
          <section className="rounded-xl border border-lx-line bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-lx-ink">Key terms</h3>
            <ul className="flex flex-wrap gap-1.5">
              {insights.terms.map((t, i) => (
                <li
                  key={t}
                  className="rounded-full border border-lx-line px-2.5 py-0.5 text-lx-ink"
                  style={{ fontSize: `${Math.max(11, 15 - i * 0.4)}px` }}
                >
                  {t}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </section>
  );
}
