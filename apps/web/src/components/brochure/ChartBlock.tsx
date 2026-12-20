"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion } from "@/lib/hooks";
import type { ChartContent } from "@/lib/types";
import { VisualBlock, isVisualKind } from "./VisualBlocks";

const PIE_OPACITY = [1, 0.75, 0.55, 0.4, 0.28, 0.18];

const fmt = (v: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(v);

export function ChartBlock({ content }: { content: ChartContent }) {
  const reduced = useReducedMotion();
  const animate = !reduced;
  const { kind, title, data } = content;
  if (isVisualKind(kind)) return <VisualBlock content={content} />;
  const summary = data.map((d) => `${d.label}: ${fmt(d.value)}`).join("; ");

  return (
    <figure className="w-full">
      <figcaption className="mb-3 text-sm font-medium">{title}</figcaption>
      <div className="h-64 w-full" role="img" aria-label={`${kind} chart: ${title}. ${summary}`}>
        <ResponsiveContainer width="100%" height="100%">
          {kind === "line" ? (
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={fmt} width={64} />
              <Tooltip formatter={(v) => fmt(Number(v))} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--brand)"
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={animate}
              />
            </LineChart>
          ) : kind === "pie" ? (
            <PieChart>
              <Tooltip formatter={(v) => fmt(Number(v))} />
              <Legend verticalAlign="bottom" height={32} iconSize={10} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="label"
                innerRadius="50%"
                outerRadius="80%"
                stroke="var(--background)"
                isAnimationActive={animate}
              >
                {data.map((d, i) => (
                  <Cell key={d.label} fill="var(--brand)" fillOpacity={PIE_OPACITY[i % PIE_OPACITY.length]} />
                ))}
              </Pie>
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={fmt} width={64} />
              <Tooltip formatter={(v) => fmt(Number(v))} cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="value" fill="var(--brand)" radius={[4, 4, 0, 0]} isAnimationActive={animate} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
