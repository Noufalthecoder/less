"use client";

import { Info } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { type Report, SIGNAL_LABEL, SIGNAL_ORDER, signalBand } from "./model";

/** Sequential single-hue ramp (light → dark) for signal counts. Text stays ink on every step. */
const RAMP = ["#FFFBF0", "#FFF0DD", "#FFDCC4", "#F9BC9C", "#F09A74"];

function step(count: number, max: number) {
  if (!count || !max) return 0;
  return Math.max(1, Math.min(4, Math.ceil((count / max) * 4)));
}

const BAND_CLS = ["text-lx-muted", "text-lx-muted", "text-[#7A4A06]", "text-lx-accent-ink"];

/**
 * Reader friction heat strip (blueprint §6.2/§6.4): one row per page, one cell per signal kind.
 * Counts are shaded per column. These are signals, not proof of confusion.
 */
export function FrictionHeatStrip({ report, previous }: { report: Report; previous?: Report }) {
  // In compare mode the cells can show either version; the Overall column always shows both.
  const [side, setSide] = React.useState<"previous" | "current">("previous");
  const shownReport = previous && side === "previous" ? previous : report;
  const other = previous ? (side === "previous" ? report : previous) : undefined;
  const pages = report.snapshot.pages.map((p) => shownReport.snapshot.pages.find((x) => x.pageId === p.pageId) ?? { ...p, signals: p.signals.map((s) => ({ ...s, count: 0 })), frictionScore: 0, missing: true });
  const max = Object.fromEntries(
    SIGNAL_ORDER.map((k) => [
      k,
      Math.max(
        ...[...pages, ...(previous?.snapshot.pages ?? [])].map((p) => p.signals.find((s) => s.kind === k)?.count ?? 0),
      ),
    ]),
  ) as Record<string, number>;

  return (
    <div>
      {previous && (
        <div className="mb-3 inline-flex rounded-lg border border-lx-line bg-lx-canvas p-0.5 text-xs" role="group" aria-label="Show signals for">
          {(["previous", "current"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={side === k}
              onClick={() => setSide(k)}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40",
                side === k ? "bg-white font-medium text-lx-ink shadow-sm" : "text-lx-muted hover:text-lx-ink",
              )}
            >
              {k === "previous" ? `v${previous.version.version} · before` : `v${report.version.version} · after`}
            </button>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-[3px] text-xs">
          <caption className="sr-only">Reading signals per page. Higher counts are shaded darker.</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[30%] pb-1 text-left font-medium text-lx-muted">
                Page
              </th>
              {SIGNAL_ORDER.map((k) => (
                <th key={k} scope="col" className="pb-1 text-center align-bottom font-medium leading-tight text-lx-muted">
                  {SIGNAL_LABEL[k]}
                </th>
              ))}
              <th scope="col" className="w-[16%] pb-1 text-left font-medium text-lx-muted">
                Overall
              </th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => {
              const band = signalBand(p.frictionScore);
              const prev = other?.snapshot.pages.find((x) => x.pageId === p.pageId);
              const missing = "missing" in p;
              return (
                <tr key={p.pageId}>
                  <th scope="row" className="truncate pr-2 text-left text-[13px] font-normal text-lx-ink">
                    {p.pageTitle}
                    {missing && <span className="ml-1.5 text-[11px] text-lx-muted">new in v{report.version.version}</span>}
                  </th>
                  {SIGNAL_ORDER.map((k) => {
                    const c = p.signals.find((s) => s.kind === k)?.count ?? 0;
                    const st = step(c, max[k] ?? 0);
                    return (
                      <td
                        key={k}
                        className="h-8 rounded-md text-center tabular-nums text-lx-ink"
                        style={{ background: RAMP[st] }}
                        title={`${p.pageTitle} — ${SIGNAL_LABEL[k]}: ${c}`}
                      >
                        {c || <span className="text-lx-muted/50">·</span>}
                      </td>
                    );
                  })}
                  <td className="pl-1">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-lx-line" aria-hidden>
                        <div className="h-full rounded-full bg-lx-accent" style={{ width: `${p.frictionScore}%` }} />
                      </div>
                      <span className={cn("whitespace-nowrap", BAND_CLS[band.level])}>{band.label}</span>
                    </div>
                    {prev && other && (
                      <p className="mt-0.5 text-[11px] text-lx-muted">
                        v{other.version.version}: {signalBand(prev.frictionScore).label.toLowerCase()}
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-lx-muted">
        <p className="flex max-w-xl items-start gap-1.5">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            <strong className="font-medium text-lx-ink">Signals, not proof of confusion.</strong> A reader may revisit a
            section because they are comparing options or reading carefully. Dwell counts only active time.
          </span>
        </p>
        <div className="flex items-center gap-1.5" aria-hidden>
          <span>Fewer</span>
          {RAMP.slice(1).map((c) => (
            <span key={c} className="h-2.5 w-5 rounded-sm" style={{ background: c }} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
