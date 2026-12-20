"use client";

/**
 * Prebuilt brochure visuals. Each takes a ChartContent so they live in the same
 * "chart" block the editor, export and the reader's Visualise tool already understand.
 * Colour comes from the brochure accent (var(--brand)) so every visual follows the theme.
 */
import { motion } from "motion/react";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useReducedMotion } from "@/lib/hooks";
import type { ChartContent, ChartDatum } from "@/lib/types";
import { cn } from "@/lib/utils";

const nf = (v: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(v);
const withUnit = (v: number, unit?: string) => {
  if (!unit) return nf(v);
  if (unit === "%") return `${nf(v)}%`;
  const cur = /^([₹$])\s*(.*)$/.exec(unit); // "₹ lakh" → ₹14.34 lakh
  if (cur) return `${cur[1]}${nf(v)}${cur[2] ? ` ${cur[2]}` : ""}`;
  return `${nf(v)} ${unit}`;
};

const SHADES = [1, 0.72, 0.5, 0.34, 0.22, 0.14];

function Grow({ pct, className, delay = 0 }: { pct: number; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  const w = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
  return (
    <motion.span
      className={cn("block h-full rounded-full bg-brand", className)}
      initial={reduced ? false : { width: 0 }}
      whileInView={{ width: w }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      style={reduced ? { width: w } : undefined}
    />
  );
}

function Frame({ title, label, children }: { title: string; label: string; children: React.ReactNode }) {
  return (
    <figure className="w-full rounded-xl border bg-white/60 p-5" data-visual>
      <figcaption className="mb-4 text-sm font-medium">{title}</figcaption>
      <div role="img" aria-label={label}>
        {children}
      </div>
    </figure>
  );
}

const summary = (c: ChartContent) => c.data.map((d) => `${d.label}: ${withUnit(d.value, c.unit)}`).join("; ");

// ------------------------------------------------------------------ donut

function Donut({ c }: { c: ChartContent }) {
  const reduced = useReducedMotion();
  const total = c.data.reduce((a, d) => a + Math.max(0, d.value), 0) || 1;
  return (
    <Frame title={c.title} label={`Share of total. ${summary(c)}`}>
      <div className="grid items-center gap-5 sm:grid-cols-[180px_1fr]">
        <div className="relative mx-auto size-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip formatter={(v) => withUnit(Number(v), c.unit)} />
              <Pie
                data={c.data}
                dataKey="value"
                nameKey="label"
                innerRadius="64%"
                outerRadius="100%"
                stroke="var(--background)"
                strokeWidth={2}
                isAnimationActive={!reduced}
              >
                {c.data.map((d, i) => (
                  <Cell key={d.label} fill="var(--brand)" fillOpacity={SHADES[i % SHADES.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Total</span>
            <span className="text-lg font-semibold tabular-nums">{withUnit(total, c.unit)}</span>
          </div>
        </div>
        <ul className="space-y-2.5">
          {c.data.map((d, i) => (
            <li key={d.label} className="flex items-start gap-3 text-sm">
              <span className="mt-1 size-3 shrink-0 rounded-sm bg-brand" style={{ opacity: SHADES[i % SHADES.length] }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{d.label}</span>
                {d.note && <span className="block text-xs text-muted-foreground">{d.note}</span>}
              </span>
              <span className="text-right tabular-nums">
                <span className="font-semibold">{Math.round((d.value / total) * 100)}%</span>
                <span className="block text-xs text-muted-foreground">{withUnit(d.value, c.unit)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}

// ------------------------------------------------------------------ progress

function Progress({ c }: { c: ChartContent }) {
  const max = c.max ?? 100;
  return (
    <Frame title={c.title} label={`Progress out of ${withUnit(max, c.unit)}. ${summary(c)}`}>
      <ul className="space-y-4">
        {c.data.map((d, i) => (
          <li key={d.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{d.label}</span>
              <span className="tabular-nums">
                <span className="font-semibold text-brand">{withUnit(d.value, c.unit)}</span>
                <span className="text-xs text-muted-foreground"> / {withUnit(max, c.unit)}</span>
              </span>
            </div>
            <span className="block h-2.5 overflow-hidden rounded-full bg-secondary">
              <Grow pct={(d.value / max) * 100} delay={i * 0.08} />
            </span>
            {d.note && <p className="mt-1 text-xs text-muted-foreground">{d.note}</p>}
          </li>
        ))}
      </ul>
    </Frame>
  );
}

// ------------------------------------------------------------------ compare (before → after)

function Compare({ c }: { c: ChartContent }) {
  const [a, b] = c.data as [ChartDatum, ChartDatum | undefined];
  if (!a || !b) return <Progress c={c} />;
  const delta = b.value - a.value;
  const rel = a.value ? (delta / Math.abs(a.value)) * 100 : 0;
  const up = delta >= 0;
  const top = Math.max(Math.abs(a.value), Math.abs(b.value), c.max ?? 0) || 1;
  const Trend = up ? TrendingUp : TrendingDown;
  return (
    <Frame title={c.title} label={`${a.label} ${withUnit(a.value, c.unit)}, ${b.label} ${withUnit(b.value, c.unit)}`}>
      <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap">
        {[a, b].map((d, i) => (
          <div key={d.label} className={cn("min-w-[120px] flex-1 rounded-lg border p-4", i === 1 && "border-brand/40 bg-brand/5")}>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{d.label}</p>
            <p className={cn("mt-1 text-3xl font-semibold tabular-nums", i === 1 && "text-brand")}>{withUnit(d.value, c.unit)}</p>
            <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-secondary">
              <Grow pct={(Math.abs(d.value) / top) * 100} className={i === 0 ? "opacity-40" : undefined} delay={i * 0.15} />
            </span>
            {d.note && <p className="mt-2 text-xs text-muted-foreground">{d.note}</p>}
          </div>
        ))}
        <div className="order-first flex w-full items-center gap-2 text-sm sm:order-none sm:w-auto sm:flex-col sm:text-center">
          <ArrowRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold tabular-nums", up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
            <Trend className="size-3.5" aria-hidden />
            {up ? "+" : "−"}
            {nf(Math.abs(delta))}
            {c.unit === "%" ? " pts" : ""}
          </span>
          {a.value !== 0 && c.unit !== "%" && <span className="text-xs text-muted-foreground">{up ? "+" : "−"}{Math.abs(rel).toFixed(0)}%</span>}
        </div>
      </div>
    </Frame>
  );
}

// ------------------------------------------------------------------ timeline (phases)

function Timeline({ c }: { c: ChartContent }) {
  const phases = c.data.reduce<(ChartDatum & { start: number })[]>((acc, d) => {
    const prev = acc[acc.length - 1];
    acc.push({ ...d, start: d.start ?? (prev ? prev.start + prev.value : 0) });
    return acc;
  }, []);
  const total = Math.max(1, ...phases.map((p) => p.start + p.value));
  const unit = c.unit ?? "weeks";
  const ticks = Array.from({ length: Math.min(total, 12) + 1 }, (_, i) => Math.round((i * total) / Math.min(total, 12)));
  return (
    <Frame title={c.title} label={`Timeline over ${total} ${unit}. ${phases.map((p) => `${p.label}: ${unit} ${p.start + 1}–${p.start + p.value}`).join("; ")}`}>
      <div className="space-y-3">
        {phases.map((ph, i) => (
          <div key={ph.label} className="grid grid-cols-[minmax(110px,190px)_1fr] items-center gap-3">
            <div className="text-sm">
              <p className="font-medium leading-tight">{ph.label}</p>
              {ph.note && <p className="text-[11px] leading-snug text-muted-foreground">{ph.note}</p>}
            </div>
            <div className="relative h-9 rounded-md bg-secondary/70">
              <motion.div
                className="absolute inset-y-1 flex items-center overflow-hidden rounded bg-brand px-2 text-[11px] font-medium text-white"
                style={{ left: `${(ph.start / total) * 100}%`, width: `${(ph.value / total) * 100}%`, opacity: 1 - i * 0.12 }}
                initial={{ scaleX: 0, originX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ duration: 0.5, delay: i * 0.12 }}
                title={ph.note}
              >
                <span className="truncate tabular-nums">
                  {ph.value === 1 ? `${unit.replace(/s$/, "")} ${ph.start + 1}` : `${unit} ${ph.start + 1}–${ph.start + ph.value}`}
                </span>
              </motion.div>
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[minmax(110px,190px)_1fr] gap-3">
          <span />
          <div className="relative h-4 text-[10px] text-muted-foreground tabular-nums">
            {ticks.map((t) => (
              <span key={t} className="absolute -translate-x-1/2" style={{ left: `${(t / total) * 100}%` }}>
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}

// ------------------------------------------------------------------ funnel

function Funnel({ c }: { c: ChartContent }) {
  const first = c.data[0]?.value || 1;
  return (
    <Frame title={c.title} label={`Funnel. ${summary(c)}`}>
      <ol className="space-y-1.5">
        {c.data.map((d, i) => {
          const pct = (d.value / first) * 100;
          return (
            <li key={d.label} className="grid grid-cols-[1fr_auto] items-center gap-3">
              <div className="flex justify-center">
                <motion.div
                  className="flex h-11 items-center justify-center rounded-md bg-brand px-3 text-sm font-semibold text-white tabular-nums"
                  style={{ opacity: 1 - i * 0.16 }}
                  initial={{ width: "8%" }}
                  whileInView={{ width: `${Math.max(pct, 18)}%` }}
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{ duration: 0.6, delay: i * 0.1 }}
                >
                  {withUnit(d.value, c.unit)}
                </motion.div>
              </div>
              <div className="w-36 text-sm">
                <p className="font-medium leading-tight">{d.label}</p>
                <p className="text-[11px] text-muted-foreground">{i === 0 ? d.note ?? "Starting point" : `${pct.toFixed(0)}% of ${c.data[0]!.label.toLowerCase()}${d.note ? ` · ${d.note}` : ""}`}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

// ------------------------------------------------------------------ steps (pipeline)

function Steps({ c }: { c: ChartContent }) {
  return (
    <Frame title={c.title} label={`Steps: ${c.data.map((d) => d.label).join(" → ")}`}>
      <ol className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${c.data.length > 5 ? 110 : 130}px, 1fr))` }}>
        {c.data.map((d, i) => (
          <motion.li
            key={d.label}
            className="relative rounded-lg border bg-white p-3"
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.35, delay: i * 0.07 }}
          >
            <span className="grid size-6 place-content-center rounded-full bg-brand text-[11px] font-semibold text-white">{i + 1}</span>
            <p className="mt-2 text-sm font-medium leading-tight">{d.label}</p>
            {d.note && <p className="mt-1 text-xs leading-snug text-muted-foreground">{d.note}</p>}
            {d.value > 0 && <p className="mt-1 text-xs font-semibold text-brand tabular-nums">{withUnit(d.value, c.unit)}</p>}
          </motion.li>
        ))}
      </ol>
    </Frame>
  );
}

export const VISUAL_KINDS = ["donut", "progress", "compare", "timeline", "funnel", "steps"] as const;
export type VisualKind = (typeof VISUAL_KINDS)[number];
export const isVisualKind = (k: string): k is VisualKind => (VISUAL_KINDS as readonly string[]).includes(k);

export function VisualBlock({ content }: { content: ChartContent }) {
  switch (content.kind) {
    case "donut":
      return <Donut c={content} />;
    case "progress":
      return <Progress c={content} />;
    case "compare":
      return <Compare c={content} />;
    case "timeline":
      return <Timeline c={content} />;
    case "funnel":
      return <Funnel c={content} />;
    case "steps":
      return <Steps c={content} />;
    default:
      return null;
  }
}
