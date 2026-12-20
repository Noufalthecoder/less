"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDuration } from "@/lib/sim/seed";
import type { Report } from "./model";

export const CHART = {
  current: "#0F9AB3",
  previous: "#AAD1DF",
  grid: "#E6E8EE",
  axis: "#5D6475",
  ink: "#151823",
};

interface Row {
  page: string;
  views: number;
  dwell: number;
  prevViews?: number;
}

function TooltipBox({
  active,
  payload,
  label,
  compare,
}: {
  active?: boolean;
  payload?: { payload: Row }[];
  label?: string;
  compare: boolean;
}) {
  if (!active || !payload?.length) return null;
  const r = payload[0]!.payload;
  return (
    <div className="rounded-lg border border-lx-line bg-white px-3 py-2 text-xs shadow-[0_8px_24px_-12px_rgba(10,37,64,0.25)]">
      <p className="mb-1 font-medium text-lx-ink">{label}</p>
      <p className="flex items-center gap-1.5 text-lx-muted">
        <span className="size-2 rounded-sm" style={{ background: CHART.current }} aria-hidden />
        <span className="tabular-nums text-lx-ink">{r.views}</span> views · avg {fmtDuration(r.dwell)} active
      </p>
      {compare && r.prevViews != null && (
        <p className="mt-0.5 flex items-center gap-1.5 text-lx-muted">
          <span className="size-2 rounded-sm" style={{ background: CHART.previous }} aria-hidden />
          <span className="tabular-nums text-lx-ink">{r.prevViews}</span> views in v1
        </p>
      )}
    </div>
  );
}

/** Views per page (horizontal bars), optionally against the previous version. */
export function EngagementChart({ report, previous }: { report: Report; previous?: Report }) {
  const rows: Row[] = report.snapshot.pages.map((p) => ({
    page: p.pageTitle,
    views: p.views,
    dwell: p.avgDwellSec,
    prevViews: previous?.snapshot.pages.find((x) => x.pageId === p.pageId)?.views,
  }));
  const compare = !!previous;
  const height = rows.length * (compare ? 34 : 28) + 24;
  return (
    <figure>
      <div style={{ height }} className="w-full" role="img" aria-label={`Views per page: ${rows.map((r) => `${r.page} ${r.views}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barGap={2} barCategoryGap={compare ? 6 : 8}>
            <CartesianGrid horizontal={false} stroke={CHART.grid} />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: CHART.axis }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="page"
              width={170}
              tick={{ fontSize: 12, fill: CHART.ink }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip cursor={{ fill: "rgba(255,244,217,0.6)" }} content={<TooltipBox compare={compare} />} />
            {compare && <Bar dataKey="prevViews" name="v1" fill={CHART.previous} radius={[0, 4, 4, 0]} maxBarSize={10} isAnimationActive={false} />}
            <Bar dataKey="views" name={`v${report.version.version}`} fill={CHART.current} radius={[0, 4, 4, 0]} maxBarSize={compare ? 10 : 14} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {compare && (
        <figcaption className="mt-2 flex items-center gap-4 text-xs text-lx-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: CHART.previous }} aria-hidden /> v1
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: CHART.current }} aria-hidden /> v{report.version.version}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
