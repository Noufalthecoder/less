"use client";

/**
 * "Process" beat as an agent swarm: a live workspace where ten labelled agent cursors work in
 * parallel — grabbing source pages, fixing the draft page (FixingStage), writing each stakeholder's
 * brochure, fact-checking and laying pages onto the brochure timeline — with a swarm activity log.
 *
 * Purely a visual simulation driven by `t` (ms since the beat started); the real fixes it shows
 * are Furrow AI findings from zenohosp-brochure.pdf. Reduced motion: no cursors, same content.
 */
import { MousePointer2 } from "lucide-react";
import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";

import { EASE } from "@/components/home/motion";
import { cn } from "@/lib/utils";
import { ZH_PAGES } from "@/lib/sim/zenohosp/brochures";
import { ZH_PAGE_COUNT, type ZhRole } from "@/lib/sim/zenohosp/constants";

import { FIX_LOG, FixingStage } from "./FixingStage";

export const SWARM_MS = 5500;

interface Agent {
  id: string;
  color: string;
  path: [number, string][];
}

// The four agents inside FixingStage (shown in the header roster and log).
const PAGE_AGENTS = [
  { id: "furrow-01", color: "#5B5BD6" },
  { id: "editor", color: "#B7791F" },
  { id: "proof-01", color: "#0F8A5F" },
  { id: "evidence-01", color: "#3E63B8" },
];

function swarmAgents(roles: ZhRole[]): Agent[] {
  const r = (i: number) => roles[i % roles.length]!.id;
  return [
    { id: "furrow-02", color: "#D7261E", path: [[0, "src-1"], [800, "src-5"], [1700, "src-9"], [2600, "src-14"], [3500, "src-16"], [4400, "src-2"]] },
    { id: "writer-02", color: "#A1458F", path: [[0, `role-${r(1)}`], [1100, `lane-${r(1)}`], [2300, "kw-1"], [3400, `role-${r(1)}`], [4500, `lane-${r(1)}`]] },
    { id: "writer-03", color: "#4A48C4", path: [[0, `role-${r(2)}`], [1300, `lane-${r(2)}`], [2500, "kw-3"], [3700, `role-${r(2)}`]] },
    { id: "evidence-02", color: "#4F46E5", path: [[0, "src-11"], [900, `lane-${r(0)}`], [1900, "src-7"], [2900, `lane-${r(1)}`], [3900, "src-4"]] },
    { id: "factcheck-01", color: "#4D7C0F", path: [[0, "fc-numbers"], [1200, "fc-claims"], [2400, "fc-evidence"], [3600, "fc-numbers"], [4600, "fc-claims"]] },
    { id: "layout-01", color: "#DB2777", path: [[0, `lane-${r(0)}`], [1000, `lane-${r(1)}`], [2000, `lane-${r(2)}`], [3000, `role-${r(0)}`], [4200, `lane-${r(0)}`]] },
  ];
}

/** Deterministic swarm log: FixingStage's real fixes + background ops from the other agents. */
function buildLog(roles: ZhRole[]): { at: number; who: string; color: string; text: string }[] {
  const labels = roles.map((r) => r.label);
  const pages = roles.map((r) => (ZH_PAGES[r.id] ?? []).map((p) => p.title));
  const bg: [string, string, (i: number) => string][] = [
    ["furrow-02", "#D7261E", (i) => [`scanned p. ${(i % ZH_PAGE_COUNT) + 1}`, "flagged term “FEFO” · p. 4", "checked claim “Zero delay” · p. 10", "flagged “∞ Scalability” · p. 1", "scanned p. 14 · dispensing flow"][i % 5]!],
    ["evidence-02", "#4F46E5", (i) => [`linked block → p. ${[11, 7, 4, 5, 9, 12][i % 6]}`, "quote matched to source", `cited p. ${[6, 8, 10, 16][i % 4]}`][i % 3]!],
    ["factcheck-01", "#4D7C0F", (i) => ["“9 modules” ✓ p. 4–5", "GSTR-1/2B/3B/9 ✓ p. 5", "no prices invented ✓", "subdomains ✓ p. 4–5", "PF · ESI · PT ✓ p. 16"][i % 5]!],
    ["layout-01", "#DB2777", (i) => { const k = i % roles.length; const t = pages[k]![Math.floor(i / roles.length) % Math.max(1, pages[k]!.length)] ?? "Overview"; return `placed “${t}” · ${labels[k]}`; }],
  ];
  const out: { at: number; who: string; color: string; text: string }[] = [];
  for (let i = 0; i < 34; i++) {
    const [who, color, text] = bg[i % bg.length]!;
    out.push({ at: 120 + i * 150, who, color, text: text(Math.floor(i / bg.length) + i) });
  }
  roles.forEach((r, i) => out.push({ at: 600 + i * 450, who: `editor-${r.id}`, color: i === 0 ? "#B7791F" : i === 1 ? "#A1458F" : "#4A48C4", text: `writing for the ${r.label} · ${(ZH_PAGES[r.id] ?? []).length} pages` }));
  const colorOf: Record<string, string> = { "furrow-01": "#5B5BD6", "editor-01": "#B7791F", "proof-01": "#0F8A5F", "evidence-01": "#3E63B8" };
  FIX_LOG.forEach((l) => out.push({ at: l.at + 300, who: l.who === "editor-01" ? `editor-${roles[0]!.id}` : l.who, color: colorOf[l.who] ?? "#5D6475", text: l.text }));
  return out.sort((a, b) => a.at - b.at);
}

const stamp = (ms: number) => `00:0${Math.floor(ms / 1000)}.${Math.floor((ms % 1000) / 100)}`;

export function SwarmStage({
  t,
  roles,
  keywords,
  reduce,
  outputs,
}: {
  t: number;
  roles: ZhRole[];
  keywords: string[];
  reduce: boolean;
  /** One node per role (progress card), rendered in the Stakeholders panel. */
  outputs: { id: string; node: React.ReactNode }[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const agents = swarmAgents(roles);
  const log = buildLog(roles);
  const roster = [...PAGE_AGENTS.map((a) => (a.id === "editor" ? { ...a, id: `editor-${roles[0]!.id}` } : a)), ...agents];

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const next: Record<string, { x: number; y: number }> = {};
      el.querySelectorAll<HTMLElement>("[data-swarm]").forEach((n) => {
        const b = n.getBoundingClientRect();
        if (!b.width) return; // hidden at this breakpoint
        next[n.dataset.swarm!] = { x: b.left - r.left + b.width * 0.5, y: b.top - r.top + b.height * 0.55 };
      });
      setPos(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [roles.length]);

  const current = (a: Agent) => [...a.path].reverse().find(([at]) => t >= at)?.[1] ?? a.path[0]![1];
  const grabbed = new Map<string, Agent>();
  agents.forEach((a) => grabbed.set(current(a), a));

  const p = Math.max(0, Math.min(1, t / (SWARM_MS - 400)));
  const totalBlocks = roles.reduce((n, r) => n + (ZH_PAGES[r.id] ?? []).reduce((m, pg) => m + pg.blocks.length, 0), 0);
  const placed = Math.round(totalBlocks * p);
  const figureBlocks = roles.reduce((n, r) => n + (ZH_PAGES[r.id] ?? []).reduce((m, pg) => m + pg.blocks.filter((b) => /\d/.test(JSON.stringify(b.content))).length, 0), 0);
  const ops = Math.round(46 + 14 * Math.sin(t / 380) + 9 * Math.sin(t / 157));
  const visibleLog = log.filter((l) => t >= l.at).slice(-17);

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-2xl border border-lx-line bg-[#FFFDF7] shadow-[0_30px_70px_-40px_rgba(120,56,20,0.45)]">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 border-b border-lx-line bg-white/70 px-4 py-2.5 text-[11.5px]">
        <span className="flex items-center gap-2 font-medium text-lx-ink">
          <span className="relative flex size-2">
            <span className={cn("absolute inline-flex size-full rounded-full bg-lx-accent opacity-60", !reduce && "animate-ping")} />
            <span className="relative inline-flex size-2 rounded-full bg-lx-accent" />
          </span>
          <span className="whitespace-nowrap">
            Writing live<span className="hidden sm:inline"> · autosaved</span>
          </span>
        </span>
        <span className="hidden font-mono text-[11px] text-lx-muted sm:inline">zenohosp-brochure.pdf → {roles.length} brochures</span>
        <span className="flex items-center gap-2">
          <span className="flex -space-x-1">
            {roster.map((a) => (
              <span key={a.id} title={a.id} className="size-3.5 rounded-full border-2 border-white" style={{ background: a.color }} />
            ))}
          </span>
          <span className="rounded-full bg-lx-ink px-2 py-0.5 font-medium whitespace-nowrap text-white tabular-nums">{roster.length} agents live</span>
        </span>
      </div>

      <div className="grid gap-3 p-3 lg:min-h-0 lg:grid-cols-[250px_minmax(0,1fr)_270px]">
        {/* Left: source + swarm activity */}
        <div className="hidden flex-col gap-3 lg:flex">
          <Panel title="Source" meta={`${ZH_PAGE_COUNT} pages · 36 passages`}>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: ZH_PAGE_COUNT }, (_, i) => {
                const key = `src-${i + 1}`;
                const by = grabbed.get(key);
                return (
                  <div
                    key={key}
                    data-swarm={key}
                    className="relative flex aspect-[3/4] flex-col gap-[2px] rounded-[4px] border bg-white p-1 transition-all duration-300"
                    style={by ? { borderColor: by.color, boxShadow: `0 0 0 1.5px ${by.color}`, transform: "translateY(-2px)" } : { borderColor: "#E6E8EE" }}
                  >
                    <span className="h-[2px] w-3/4 rounded-full bg-[#4A48C4]/40" />
                    <span className="h-[2px] w-full rounded-full bg-lx-line" />
                    <span className="h-[2px] w-2/3 rounded-full bg-lx-line" />
                    <span className="mt-auto text-[8px] leading-none text-lx-muted tabular-nums">{i + 1}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
          <Panel title="Swarm activity" meta={<span className="font-mono text-lx-accent-ink tabular-nums">{ops} ops/s</span>} className="flex-1">
            <ul className="h-[300px] space-y-[3px] overflow-hidden font-mono text-[10.5px] leading-[1.35]" aria-live="off">
              {visibleLog.map((l, i) => (
                <li key={`${i}-${l.at}-${l.who}`} className={cn("flex gap-1.5 truncate", i === visibleLog.length - 1 && "rounded bg-lx-cream/70")}>
                  <span className="shrink-0 text-lx-muted tabular-nums">{stamp(l.at)}</span>
                  <span className="shrink-0 border-l-2 pl-1 font-medium" style={{ borderColor: l.color, color: l.color }}>
                    {l.who}
                  </span>
                  <span className="truncate text-lx-ink/80">{l.text}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        {/* Centre: the page being fixed */}
        <div className="min-w-0">
          <FixingStage t={t - 250} editorLabel={roles[0]!.id} reduce={reduce} showLog={false} />
          <div className="mt-2 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-lx-line bg-white px-3 py-1 text-[11.5px] text-lx-muted tabular-nums">
              <span className="font-medium text-lx-ink">{roster.length} agents</span> · {placed}/{totalBlocks} blocks placed · every block cited
            </span>
          </div>
              {/* Brochure timeline */}
              <div className="mt-3 hidden rounded-xl border border-lx-line bg-white p-2.5 lg:block">
            <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-medium tracking-[0.08em] text-lx-muted uppercase">
              <span>Brochure timeline</span>
              <span className="font-mono tracking-normal normal-case tabular-nums">{stamp(Math.min(t, SWARM_MS))} / {stamp(SWARM_MS)}</span>
            </div>
            <div className="relative space-y-1">
              {roles.map((r, ri) => {
                const titles = (ZH_PAGES[r.id] ?? []).map((pg) => pg.title);
                const lp = Math.max(0, Math.min(1, (t - ri * 250) / (SWARM_MS - 900)));
                const shown = Math.floor(lp * titles.length + 0.0001);
                const by = grabbed.get(`lane-${r.id}`);
                return (
                  <div key={r.id} className="flex items-center gap-2">
                    <span className="w-24 shrink-0 truncate text-[11px] font-medium text-lx-ink">{r.label}</span>
                    <div
                      data-swarm={`lane-${r.id}`}
                      className="flex h-6 min-w-0 flex-1 gap-1 overflow-hidden rounded-md border bg-lx-canvas/60 p-0.5 transition-shadow"
                      style={by ? { borderColor: by.color, boxShadow: `0 0 0 1px ${by.color}` } : { borderColor: "#E6E8EE" }}
                    >
                      {titles.map((title, i) => (
                        <motion.span
                          key={`${r.id}-${i}`}
                          initial={false}
                          animate={{ opacity: i < shown ? 1 : 0, scaleX: i < shown ? 1 : 0.4 }}
                          transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
                          className="flex min-w-0 flex-1 origin-left items-center truncate rounded-[4px] px-1.5 text-[10px] font-medium text-white"
                          style={{ background: ["#4A48C4", "#B7791F", "#4A48C4"][ri % 3] }}
                        >
                          {title}
                        </motion.span>
                      ))}
                    </div>
                  </div>
                );
              })}
              <span aria-hidden className="pointer-events-none absolute top-0 bottom-0 w-px bg-lx-accent" style={{ left: `calc(104px + (100% - 104px) * ${p})` }} />
            </div>
          </div>
          {/* Mobile: compact activity */}
          <ul className="mt-3 space-y-1 font-mono text-[10.5px] lg:hidden">
            {visibleLog.slice(-4).map((l, i) => (
              <li key={`m-${i}-${l.at}-${l.who}`} className="flex gap-1.5 truncate">
                <span className="shrink-0 font-medium" style={{ color: l.color }}>
                  {l.who}
                </span>
                <span className="truncate text-lx-ink/80">{l.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: stakeholder outputs, fact check, keywords */}
        <div className="flex min-w-0 flex-col gap-3">
          <Panel title="Stakeholders" meta={`${roles.length} brochures`}>
            <div className="grid gap-2">
              {outputs.map((o) => (
                <div key={o.id} data-swarm={`role-${o.id}`} className="min-w-0">
                  {o.node}
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Fact check" meta="live" className="hidden lg:block">
            <Meter swarm="fc-numbers" label="Blocks with figures checked" value={`${Math.round(figureBlocks * p)}/${figureBlocks}`} fill={p} tone="#0F8A5F" by={grabbed.get("fc-numbers")} />
            <Meter swarm="fc-claims" label="Unsupported claims flagged" value={`${Math.min(3, Math.floor(p * 3.4))}`} fill={Math.min(1, p * 1.15)} tone="#5B5BD6" by={grabbed.get("fc-claims")} />
            <Meter swarm="fc-evidence" label="Blocks linked to a page" value={`${placed}/${totalBlocks}`} fill={p} tone="#3E63B8" by={grabbed.get("fc-evidence")} />
          </Panel>
          <Panel title="Keywords" meta={`${keywords.length}`} className="hidden lg:block">
            <div className="flex flex-wrap gap-1">
              {keywords.slice(0, 8).map((k, i) => {
                const by = grabbed.get(`kw-${i}`);
                return (
                  <span
                    key={k}
                    data-swarm={`kw-${i}`}
                    className="rounded-full bg-lx-cream px-2 py-0.5 text-[11px] font-medium text-lx-ink transition-shadow"
                    style={by ? { boxShadow: `0 0 0 1.5px ${by.color}` } : undefined}
                  >
                    {k}
                  </span>
                );
              })}
            </div>
          </Panel>
        </div>
      </div>

      {/* Agent cursors (swarm layer; the page agents live inside FixingStage) */}
      {!reduce &&
        agents.map((a) => {
          const target = current(a);
          const at = pos[target];
          if (!at) return null;
          const moving = a.path.some(([when]) => t >= when && t < when + 260);
          return (
            <motion.div
              key={a.id}
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 z-20"
              initial={false}
              animate={{ x: at.x, y: at.y }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              <motion.span animate={{ scale: moving ? 0.85 : 1 }} transition={{ duration: 0.15 }} className="block">
                <MousePointer2 className="size-[17px] drop-shadow-sm" style={{ color: a.color, fill: a.color }} strokeWidth={1.5} />
              </motion.span>
              <span className="ml-3 -mt-0.5 inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap text-white shadow-sm" style={{ background: a.color }}>
                {a.id}
              </span>
            </motion.div>
          );
        })}
    </div>
  );
}

function Panel({ title, meta, children, className }: { title: string; meta?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-lx-line bg-white p-2.5", className)}>
      <header className="mb-2 flex items-center justify-between gap-2 text-[10.5px] font-medium tracking-[0.08em] text-lx-muted uppercase">
        <span>{title}</span>
        {meta && <span className="tracking-normal normal-case">{meta}</span>}
      </header>
      {children}
    </section>
  );
}

function Meter({ swarm, label, value, fill, tone, by }: { swarm: string; label: string; value: string; fill: number; tone: string; by?: Agent }) {
  return (
    <div data-swarm={swarm} className="mb-2 rounded-md p-1 transition-shadow last:mb-0" style={by ? { boxShadow: `0 0 0 1.5px ${by.color}` } : undefined}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-lx-ink/80">{label}</span>
        <span className="font-mono font-medium text-lx-ink tabular-nums">{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-lx-line">
        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.round(fill * 100)}%`, background: tone }} />
      </div>
    </div>
  );
}
