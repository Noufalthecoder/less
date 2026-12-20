"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { cn } from "@/lib/utils";

import type { FurrowCategory, FurrowFinding, ReadinessRow } from "./model";
import { countByCategory, countBySeverity, frictionByPage } from "./model";

/** Chart tokens. Severity / readiness use the app's status hues (validated: no adjacent pair under ΔE 12 for CVD). */
export const FC = {
  ink: "#0A2540",
  axis: "#4B6478",
  grid: "#D5E8EE",
  surface: "#FFFFFF",
  bar: "#E58A52",
  barMuted: "#C2E2ED",
  high: "#D7261E",
  medium: "#D99A1E",
  low: "#73909B",
  addressed: "#2F8A4E",
  partial: "#D99A1E",
  gap: "#D7261E",
} as const;

const SEV_COLOR = { 3: FC.high, 2: FC.medium, 1: FC.low } as const;

function Tile({ title, hint, children, className }: { title: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <figure className={cn("flex min-w-0 flex-col rounded-xl border border-lx-line bg-white p-4", className)}>
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-lx-ink">{title}</span>
        {hint && <span className="text-[11px] text-lx-muted">{hint}</span>}
      </figcaption>
      <div className="mt-3 flex-1">{children}</div>
    </figure>
  );
}

function TipBox({ active, payload, render }: { active?: boolean; payload?: { payload: unknown }[]; render: (row: never) => ReactNode }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-lx-line bg-white px-3 py-2 text-xs shadow-[0_8px_24px_-12px_rgba(10,37,64,0.25)]">
      {render(payload[0]!.payload as never)}
    </div>
  );
}

const Key = ({ color }: { color: string }) => <span aria-hidden className="inline-block h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} />;

// ------------------------------------------------------------------ severity donut

export function SeverityDonut({ findings }: { findings: FurrowFinding[] }) {
  const rows = countBySeverity(findings);
  const total = findings.length;
  return (
    <Tile title="By severity" hint={`${total} findings`}>
      <div className="flex items-center gap-4">
        <div className="relative size-[116px] shrink-0" role="img" aria-label={`Findings by severity: ${rows.map((r) => `${r.label} ${r.count}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={rows.filter((r) => r.count > 0)}
                dataKey="count"
                nameKey="label"
                innerRadius={38}
                outerRadius={56}
                startAngle={90}
                endAngle={-270}
                stroke={FC.surface}
                strokeWidth={2}
                cornerRadius={3}
                isAnimationActive={false}
              >
                {rows
                  .filter((r) => r.count > 0)
                  .map((r) => (
                    <Cell key={r.severity} fill={SEV_COLOR[r.severity]} />
                  ))}
              </Pie>
              <Tooltip
                content={
                  <TipBox
                    render={(r: { label: string; count: number }) => (
                      <p className="flex items-center gap-1.5 text-lx-muted">
                        <span className="font-semibold text-lx-ink tabular-nums">{r.count}</span> {r.label.toLowerCase()} severity
                      </p>
                    )}
                  />
                }
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-[22px] leading-none font-semibold text-lx-ink">{total}</div>
              <div className="mt-0.5 text-[10px] text-lx-muted">findings</div>
            </div>
          </div>
        </div>
        <ul className="min-w-0 flex-1 space-y-2 text-[12.5px]">
          {rows.map((r) => (
            <li key={r.severity} className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SEV_COLOR[r.severity] }} />
              <span className="flex-1 text-lx-muted">{r.label}</span>
              <span className="font-semibold text-lx-ink tabular-nums">{r.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </Tile>
  );
}

// ------------------------------------------------------------------ findings by category

export function CategoryBars({
  findings,
  active,
  onPick,
}: {
  findings: FurrowFinding[];
  active: FurrowCategory | null;
  onPick: (c: FurrowCategory) => void;
}) {
  const rows = countByCategory(findings);
  const height = rows.length * 22 + 4;
  return (
    <Tile title="By category" hint="Click a bar to filter">
      <div style={{ height }} className="w-full" role="img" aria-label={`Findings by category: ${rows.map((r) => `${r.label} ${r.count}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 22, bottom: 0, left: 0 }} barCategoryGap={5}>
            <XAxis type="number" hide allowDecimals={false} domain={[0, "dataMax"]} />
            <YAxis type="category" dataKey="label" width={132} interval={0} tick={{ fontSize: 11.5, fill: FC.axis }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: "rgba(255,244,217,0.6)" }}
              content={
                <TipBox
                  render={(r: { label: string; count: number }) => (
                    <p className="text-lx-muted">
                      <span className="font-semibold text-lx-ink tabular-nums">{r.count}</span> · {r.label}
                    </p>
                  )}
                />
              }
            />
            <Bar
              dataKey="count"
              radius={[0, 4, 4, 0]}
              maxBarSize={12}
              isAnimationActive={false}
              className="cursor-pointer"
              onClick={(d: { payload?: { id?: FurrowCategory } }) => d.payload?.id && onPick(d.payload.id)}
            >
              {rows.map((r) => (
                <Cell key={r.id} fill={!active || active === r.id ? FC.bar : FC.barMuted} />
              ))}
              <LabelList dataKey="count" position="right" offset={6} style={{ fontSize: 11.5, fill: FC.ink, fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Tile>
  );
}

// ------------------------------------------------------------------ stakeholder readiness

const READINESS_KEYS = [
  { key: "addressed", label: "Addressed", color: FC.addressed },
  { key: "partial", label: "Partial", color: FC.partial },
  { key: "gap", label: "Gap", color: FC.gap },
] as const;

export function ReadinessBars({ rows }: { rows: ReadinessRow[] }) {
  const height = rows.length * (rows.length > 4 ? 20 : 28) + 4;
  return (
    <Tile
      title="Stakeholder readiness"
      hint={
        <span className="flex items-center gap-2.5">
          {READINESS_KEYS.map((k) => (
            <span key={k.key} className="inline-flex items-center gap-1">
              <span aria-hidden className="size-2 rounded-[2px]" style={{ background: k.color }} />
              {k.label}
            </span>
          ))}
        </span>
      }
    >
      <div style={{ height }} className="w-full" role="img" aria-label={`Requirements met per stakeholder: ${rows.map((r) => `${r.role}: ${r.addressed} addressed, ${r.partial} partial, ${r.gap} gap`).join("; ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 4, bottom: 0, left: 0 }} barCategoryGap={rows.length > 4 ? 4 : 7}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="role" width={118} interval={0} tick={{ fontSize: 11.5, fill: FC.axis }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: "rgba(255,244,217,0.6)" }}
              content={
                <TipBox
                  render={(r: ReadinessRow) => (
                    <div className="space-y-0.5">
                      <p className="mb-1 font-medium text-lx-ink">{r.role}</p>
                      {READINESS_KEYS.map((k) => (
                        <p key={k.key} className="flex items-center gap-1.5 text-lx-muted">
                          <Key color={k.color} />
                          <span className="font-semibold text-lx-ink tabular-nums">{r[k.key]}</span> {k.label.toLowerCase()}
                        </p>
                      ))}
                    </div>
                  )}
                />
              }
            />
            {READINESS_KEYS.map((k, i) => (
              <Bar
                key={k.key}
                dataKey={k.key}
                stackId="r"
                fill={k.color}
                stroke={FC.surface}
                strokeWidth={2}
                maxBarSize={14}
                radius={i === READINESS_KEYS.length - 1 ? [0, 4, 4, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-lx-muted">What each reader needs, against what the source says. A gap means the source is silent.</p>
    </Tile>
  );
}

// ------------------------------------------------------------------ friction by page (heat strip)

const HEAT = ["#F0F8FA", "#FBE3DC", "#F6BFB2", "#EE8F7C", "#D7261E"] as const;
const heatStep = (score: number) => (score === 0 ? 0 : score <= 1 ? 1 : score <= 2 ? 2 : score <= 4 ? 3 : 4);

export function PageStrip({ findings, pageCount, onPage }: { findings: FurrowFinding[]; pageCount: number; onPage?: (page: number) => void }) {
  const rows = frictionByPage(findings, pageCount);
  return (
    <div className="rounded-xl border border-lx-line bg-white px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-lx-ink">Friction by page</span>
        <span className="flex items-center gap-1.5 text-[11px] text-lx-muted">
          Less
          {HEAT.map((c) => (
            <span key={c} aria-hidden className="size-2.5 rounded-[3px] ring-1 ring-lx-line ring-inset" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
      <ol className="mt-2.5 grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${pageCount}, minmax(0, 1fr))` }} aria-label="Friction by source page">
        {rows.map((r) => {
          const label = `Page ${r.page}: ${r.count ? `${r.count} finding${r.count > 1 ? "s" : ""}` : "no findings"}`;
          return (
            <li key={r.page} className="min-w-0">
              <button
                type="button"
                title={label}
                aria-label={label}
                disabled={!r.count || !onPage}
                onClick={() => onPage?.(r.page)}
                className="group block w-full rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/50 disabled:cursor-default"
              >
                <span
                  className="block h-5 rounded-[4px] transition-[filter] group-enabled:group-hover:brightness-95"
                  style={{ background: HEAT[heatStep(r.score)] }}
                />
                <span className="mt-1 block text-center text-[10px] text-lx-muted tabular-nums">{r.page}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
