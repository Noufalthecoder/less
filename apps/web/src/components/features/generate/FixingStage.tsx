"use client";

/**
 * "Process" beat of the generation screen: several agent cursors work on the same page at once,
 * like a multiplayer editor. Each cursor moves to a real problem from zenohosp-brochure.pdf,
 * selects it and fixes it (typed in), while another drops evidence chips onto the blocks.
 *
 * Driven by `t` (ms since the beat started). Cursor targets are measured from the DOM so the
 * pointers land on the words they fix at any width. Reduced motion: no cursors, fixes still appear.
 */
import { Check, Flag, MousePointer2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";

import { EASE } from "@/components/home/motion";
import { cn } from "@/lib/utils";

type FixId = "modules" | "plus70" | "dense" | "managemen" | "maintanence" | "asset" | "ev1" | "ev2" | "ev3" | "rest";

interface Cursor {
  id: string;
  name: string;
  color: string;
  /** [time ms, target] — the cursor glides to each target at that time. */
  path: [number, FixId][];
}

/** When each fix is selected (highlight) and applied (text typed in). */
const FIX: Record<string, { select: number; apply: number }> = {
  modules: { select: 650, apply: 1150 },
  plus70: { select: 2300, apply: 2750 },
  dense: { select: 900, apply: 1800 },
  managemen: { select: 500, apply: 900 },
  maintanence: { select: 1700, apply: 2100 },
  asset: { select: 2800, apply: 3200 },
  ev1: { select: 700, apply: 700 },
  ev2: { select: 1700, apply: 1700 },
  ev3: { select: 2700, apply: 2700 },
};
const TYPE_MS = 450;

export const FIX_LOG: { at: number; who: string; text: string }[] = [
  { at: 900, who: "proof-01", text: "“MANAGEMEN” → “MANAGEMENT” · p. 9" },
  { at: 1150, who: "furrow-01", text: "Cover says 8 modules, map lists 9 → “9 connected modules” · p. 4–5" },
  { at: 1800, who: "editor-01", text: "Dense paragraph condensed for the reader · p. 2" },
  { at: 2100, who: "proof-01", text: "“Maintanence” → “Maintenance” · p. 1" },
  { at: 2750, who: "furrow-01", text: "“+70” has no unit or context → flagged for the author · p. 2" },
  { at: 3200, who: "proof-01", text: "asset.zenohosp.com → assets.zenohosp.com (as on p. 5)" },
  { at: 3500, who: "evidence-01", text: "Every block linked to its source page" },
];

function typed(t: number, at: number, from: string, to: string): { text: string; state: "before" | "selected" | "typing" | "done" } {
  if (t < at) return { text: from, state: "before" };
  const n = Math.floor(((t - at) / TYPE_MS) * to.length);
  return n >= to.length ? { text: to, state: "done" } : { text: to.slice(0, Math.max(1, n)), state: "typing" };
}

export function FixingStage({ t, editorLabel, reduce, showLog = true }: { t: number; editorLabel: string; reduce: boolean; showLog?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Partial<Record<FixId, { x: number; y: number }>>>({});

  const cursors: Cursor[] = [
    { id: "furrow", name: "furrow-01", color: "#0F9AB3", path: [[0, "rest"], [150, "modules"], [1900, "plus70"], [3300, "rest"]] },
    { id: "editor", name: `editor-${editorLabel.toLowerCase().replace(/[^a-z]+/g, "")}`, color: "#B7791F", path: [[0, "rest"], [350, "dense"], [2600, "rest"]] },
    { id: "proof", name: "proof-01", color: "#0F8A5F", path: [[0, "rest"], [100, "managemen"], [1350, "maintanence"], [2450, "asset"], [3600, "rest"]] },
    { id: "evidence", name: "evidence-01", color: "#3E63B8", path: [[0, "rest"], [300, "ev1"], [1300, "ev2"], [2300, "ev3"], [3400, "rest"]] },
  ];

  // Measure where each fix target sits inside the stage (re-measured on resize).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const next: Partial<Record<FixId, { x: number; y: number }>> = {};
      el.querySelectorAll<HTMLElement>("[data-fix]").forEach((n) => {
        const b = n.getBoundingClientRect();
        next[n.dataset.fix as FixId] = { x: b.left - r.left + Math.min(b.width * 0.55, 90), y: b.top - r.top + b.height * 0.6 };
      });
      next.rest = { x: r.width - 40, y: r.height - 30 };
      setPos(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const sel = (id: string) => t >= FIX[id]!.select && t < FIX[id]!.apply;
  const modules = typed(t, FIX.modules!.apply, "8 Integrated Modules", "9 connected modules");
  const managemen = typed(t, FIX.managemen!.apply, "LAB & RADIOLOGY MANAGEMEN", "LAB & RADIOLOGY MANAGEMENT");
  const maint = typed(t, FIX.maintanence!.apply, "Maintanence", "Maintenance");
  const asset = typed(t, FIX.asset!.apply, "asset.zenohosp.com", "assets.zenohosp.com");
  const denseDone = t >= FIX.dense!.apply;
  const flagged = t >= FIX.plus70!.apply;
  const log = FIX_LOG.filter((l) => t >= l.at);

  return (
    <div className="w-full">
      <div ref={box} className="relative overflow-hidden rounded-2xl border border-lx-line bg-white p-5 shadow-[0_24px_48px_-32px_rgba(120,56,20,0.35)] sm:p-7" aria-label="Agents fixing the brochure page">
        <div className="flex items-center justify-between text-[10.5px] font-medium tracking-[0.08em] text-lx-muted uppercase">
          <span>ZenoHosp · page 1 draft</span>
          <span className="flex items-center gap-1 normal-case tracking-normal">
            <span className="flex -space-x-1">
              {cursors.map((c) => (
                <span key={c.id} className="size-3.5 rounded-full border-2 border-white" style={{ background: c.color }} />
              ))}
            </span>
            {cursors.length} agents editing
          </span>
        </div>

        {/* Block 1: heading + stats */}
        <Block evidence="p. 1" shown={t >= FIX.ev1!.apply} fix="ev1">
          <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.02em] text-lx-ink sm:text-[22px]">The hospital, finally on one OS</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Stat fix="modules" selected={sel("modules")} state={modules.state} color="#0F9AB3">
              {modules.text}
            </Stat>
            <Stat>1 login for everything</Stat>
            <Stat fix="plus70" selected={sel("plus70")} color="#0F9AB3" flagged={flagged}>
              +70 clients
            </Stat>
          </div>
        </Block>

        {/* Block 2: dense paragraph */}
        <Block evidence="p. 2" shown={t >= FIX.ev2!.apply} fix="ev2">
          <p data-fix="dense" className={cn("rounded-md px-1 -mx-1 text-[13px] leading-relaxed transition-colors", sel("dense") ? "bg-[#B7791F]/15 text-lx-ink" : "text-lx-ink/80")}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={denseDone ? "after" : "before"} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                {denseDone
                  ? "Most hospitals run HMS, billing and inventory in separate systems. That is where money leaks — ZenoHosp puts them on one OS."
                  : "Zeno Hosp is built to solve one problem: hospitals are operationally broken. Most hospitals today run on disconnected systems, HMS in one place, billing in another, inventory in spreadsheets, and critical decisions based on incomplete data. This leads to delays, revenue leakage, and constant dependency on manual processes."}
              </motion.span>
            </AnimatePresence>
          </p>
        </Block>

        {/* Block 3: module line with typos */}
        <Block evidence="p. 5" shown={t >= FIX.ev3!.apply} fix="ev3">
          <div className="flex flex-wrap gap-1.5 text-[12px]">
            <Word fix="managemen" selected={sel("managemen")} state={managemen.state}>
              {managemen.text}
            </Word>
            <Word fix="maintanence" selected={sel("maintanence")} state={maint.state}>
              {maint.text}
            </Word>
            <Word fix="asset" selected={sel("asset")} state={asset.state} mono>
              {asset.text}
            </Word>
          </div>
        </Block>

        {/* Agent cursors */}
        {!reduce &&
          cursors.map((c) => {
            const target = [...c.path].reverse().find(([at]) => t >= at)?.[1] ?? "rest";
            const p = pos[target] ?? pos.rest;
            if (!p) return null;
            const clicking = Object.entries(FIX).some(([id, f]) => target === id && ((t >= f.select && t < f.select + 220) || (t >= f.apply && t < f.apply + 220)));
            return (
              <motion.div
                key={c.id}
                aria-hidden
                className="pointer-events-none absolute top-0 left-0 z-10"
                initial={false}
                animate={{ x: p.x, y: p.y }}
                transition={{ duration: 0.75, ease: EASE }}
              >
                <motion.span animate={{ scale: clicking ? 0.82 : 1 }} transition={{ duration: 0.12 }} className="block">
                  <MousePointer2 className="size-[18px] drop-shadow-sm" style={{ color: c.color, fill: c.color }} strokeWidth={1.5} />
                </motion.span>
                {clicking && <span className="absolute -top-1 -left-1 size-6 animate-ping rounded-full opacity-40" style={{ background: c.color }} />}
                <span className="ml-3 -mt-0.5 inline-block rounded-md px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-white shadow-sm" style={{ background: c.color }}>
                  {c.name}
                </span>
              </motion.div>
            );
          })}
      </div>

      {/* Live change log */}
      {showLog && (
      <ul className="mt-3 h-[72px] space-y-1 overflow-hidden text-[12px]" aria-live="polite">
        <AnimatePresence initial={false}>
          {log.slice(-3).map((l) => (
            <motion.li
              key={l.at}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="flex items-center gap-2 truncate"
            >
              <Check className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
              <span className="font-medium text-lx-ink">{l.who}</span>
              <span className="truncate text-lx-muted">{l.text}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      )}
    </div>
  );
}

function Block({ children, evidence, shown, fix }: { children: React.ReactNode; evidence: string; shown: boolean; fix: FixId }) {
  return (
    <div className="relative mt-4 border-l-2 border-transparent pr-14">
      {children}
      <span data-fix={fix} className="absolute top-0 right-0 inline-flex h-5 w-12 items-center justify-end">
        <AnimatePresence>
          {shown && (
            <motion.span
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="rounded-full bg-[#3E63B8]/10 px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-[#3E63B8]"
            >
              {evidence}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}

function Stat({ children, fix, selected, state, color, flagged }: { children: React.ReactNode; fix?: FixId; selected?: boolean; state?: string; color?: string; flagged?: boolean }) {
  return (
    <span
      data-fix={fix}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors",
        selected ? "border-transparent" : "border-lx-line",
        state === "done" ? "bg-emerald-50 text-emerald-800" : "bg-lx-canvas text-lx-ink",
      )}
      style={selected && color ? { background: `${color}22`, boxShadow: `0 0 0 1.5px ${color}` } : undefined}
    >
      {children}
      {state === "typing" && <span className="h-3.5 w-px animate-pulse bg-lx-ink" />}
      {flagged && (
        <span className="inline-flex items-center gap-0.5 rounded bg-[#0F9AB3]/12 px-1 text-[10.5px] text-[#0B7D93]">
          <Flag className="size-2.5" aria-hidden /> needs source
        </span>
      )}
    </span>
  );
}

function Word({ children, fix, selected, state, mono }: { children: React.ReactNode; fix: FixId; selected: boolean; state: string; mono?: boolean }) {
  return (
    <span
      data-fix={fix}
      className={cn(
        "inline-flex items-center rounded-md px-2 py-1 transition-colors",
        mono && "font-mono text-[11.5px]",
        selected ? "bg-[#0F8A5F]/15 ring-1 ring-[#0F8A5F]" : state === "done" ? "bg-emerald-50 text-emerald-800" : state === "before" ? "bg-[#FDE3DE] text-[#9B2C14] underline decoration-wavy decoration-[#0F9AB3]/60 underline-offset-2" : "bg-lx-canvas",
      )}
    >
      {children}
      {state === "typing" && <span className="ml-px h-3.5 w-px animate-pulse bg-lx-ink" />}
    </span>
  );
}
