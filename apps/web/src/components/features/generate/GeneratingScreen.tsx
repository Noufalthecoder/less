"use client";

import { ArrowRight, Check, FolderOpen, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { SimButton } from "@/components/sim/ui/Button";
import { roleTint } from "@/components/sim/ui/RoleChip";
import { useSimStore } from "@/lib/sim/store";
import type { StakeholderRoleId } from "@/lib/sim/types";
import { ZH_PAGES } from "@/lib/sim/zenohosp/brochures";
import { ZH_COMPANY, ZH_GENERATION_MS, ZH_PAGE_COUNT, ZH_ROLE_BY_ID, ZH_ROUTES, type ZhRole, type ZhRoleId } from "@/lib/sim/zenohosp/constants";
import { cn } from "@/lib/utils";

import { parseGenerating } from "./params";

/**
 * Beat sheet (from the 13 s product Short, compressed to ZH_GENERATION_MS = 10 s):
 *   0–2 s    Result first — a finished cover, "17 pages. 3 brochures."
 *   2–4 s    Input — the chosen stakeholders and keywords arrive
 *   4–8.5 s  Process — one card per reader builds page by page, checklist ticking
 *   8.5–10 s Payoff + CTA — "Ready", Open folder
 */
const T = { input: 2000, process: 4000, ready: 8500, end: ZH_GENERATION_MS } as const;
const PHASES = [
  { id: "result", label: "Result", at: 0 },
  { id: "input", label: "Input", at: T.input },
  { id: "process", label: "Process", at: T.process },
  { id: "ready", label: "Ready", at: T.ready },
] as const;

const CARD_STAGGER = 280;
const CARD_SPAN = T.ready - T.process - CARD_STAGGER * 2 - 200; // every card finishes before "Ready"
const TINT_KEY: Record<ZhRoleId, StakeholderRoleId> = { ceo: "ceo", pm: "pm", dev: "dev" as StakeholderRoleId };

const FALLBACK_PAGES: Record<ZhRoleId, string[]> = {
  ceo: ["Overview", "Where money leaks", "One OS", "Visibility", "Compliance", "Next steps"],
  pm: ["Overview", "Patient journey", "Module map", "OT to billing", "Handoffs", "Open questions"],
  dev: ["Overview", "Architecture", "Single sign-on", "Event flow", "Inventory routing", "Open questions"],
};
const pageTitles = (id: ZhRoleId) => {
  const t = (ZH_PAGES[id] ?? []).map((p) => p.title);
  return t.length >= 3 ? t : FALLBACK_PAGES[id];
};

/** Route body for /app/brochures/generating (reads the query). */
export function GeneratingRoute() {
  const params = useSearchParams();
  const input = useMemo(() => parseGenerating((k) => params?.get(k) ?? null), [params]);
  return <GeneratingScreen roles={input.roles} keywords={input.keywords} />;
}

export function GeneratingScreen({ roles, keywords }: { roles: ZhRoleId[]; keywords: string[] }) {
  const router = useRouter();
  const reduce = useReduceMotion();
  const zhGenerate = useSimStore((s) => s.zhGenerate);
  const [t, setT] = useState(0);
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    zhGenerate({ roles, keywords });
    router.replace(ZH_ROUTES.folder);
  }, [zhGenerate, roles, keywords, router]);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => setT(Math.min(performance.now() - start, T.end)), 50);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (t >= T.end) finish();
  }, [t, finish]);

  const picked = roles.map((r) => ZH_ROLE_BY_ID[r]);
  const n = picked.length;
  const phase = t >= T.ready ? 3 : t >= T.process ? 2 : t >= T.input ? 1 : 0;
  const brochures = `${n} brochure${n > 1 ? "s" : ""}`;

  const headline = [
    `${ZH_PAGE_COUNT} pages. ${brochures}.`,
    `For: ${picked.map((r) => r.label).join(" · ")}`,
    n > 1 ? "Writing for each reader" : `Writing for the ${picked[0]!.label}`,
    `Ready — ${brochures} in the ${ZH_COMPANY} folder`,
  ][phase]!;
  const sub = [
    `${ZH_COMPANY} product brochure → ${n > 1 ? "one interactive brochure per stakeholder" : "an interactive brochure"}`,
    `${keywords.length} keyword${keywords.length === 1 ? "" : "s"} to emphasise`,
    "Every block keeps a link to the page it came from",
    "Saved as v1 drafts. Preview, edit and release from the folder.",
  ][phase]!;

  const fade = (delay = 0) =>
    reduce
      ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0 } } }
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE, delay } },
          exit: { opacity: 0, y: -6, transition: { duration: 0.2 } },
        };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-[1040px] flex-col overflow-x-clip" data-testid="generating" data-phase={PHASES[phase]!.id}>
      {/* Header: phase stepper + skip */}
      <div className="flex items-center justify-between gap-4">
        <ol className="flex items-center gap-1.5 text-[11.5px]" aria-label="Generation progress">
          {PHASES.map((p, i) => (
            <li key={p.id} className="flex items-center gap-1.5" aria-current={i === phase ? "step" : undefined}>
              {i > 0 && <span aria-hidden className={cn("h-px w-4 sm:w-6", i <= phase ? "bg-lx-ink/40" : "bg-lx-line")} />}
              <span className={cn("font-medium", i === phase ? "text-lx-ink" : i < phase ? "text-lx-muted" : "text-lx-muted/60")}>{p.label}</span>
            </li>
          ))}
        </ol>
        <button type="button" onClick={finish} className="rounded text-[12.5px] text-lx-muted underline-offset-4 hover:text-lx-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40">
          Skip
        </button>
      </div>
      <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-lx-cream" role="progressbar" aria-label="Generating brochures" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((t / T.end) * 100)}>
        <div className="h-full rounded-full bg-lx-accent" style={{ width: `${(t / T.end) * 100}%` }} />
      </div>

      {/* Headline */}
      <div className="mt-10 min-h-[92px] text-center sm:mt-14" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={phase} {...fade()}>
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-balance text-lx-ink sm:text-[36px]">{headline}</h1>
            <p className="mt-2 text-[13.5px] text-lx-muted sm:text-[14.5px]">{sub}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Stage */}
      <div className="mt-8 flex flex-1 flex-col items-center sm:mt-10">
        <AnimatePresence mode="wait" initial={false}>
          {phase === 0 && (
            <motion.div key="result" {...fade(0.1)} className="w-full">
              <CoverStack roles={picked} reduce={reduce} />
            </motion.div>
          )}
          {phase === 1 && (
            <motion.div key="input" {...fade()} className="w-full">
              <InputBeat roles={picked} keywords={keywords} t={t - T.input} reduce={reduce} />
            </motion.div>
          )}
          {phase >= 2 && (
            <motion.div key="process" {...fade()} className="w-full">
              <div className={cn("grid gap-3 sm:gap-4", n === 1 ? "mx-auto max-w-sm" : n === 2 ? "mx-auto max-w-2xl sm:grid-cols-2" : "md:grid-cols-3")}>
                {picked.map((r, i) => (
                  <BuildCard key={r.id} role={r} keywords={keywords} t={t - T.process - i * CARD_STAGGER} reduce={reduce} />
                ))}
              </div>
              <div className="mt-8 flex min-h-[44px] justify-center">
                <AnimatePresence>
                  {phase === 3 && (
                    <motion.div {...fade(0.05)} className="flex flex-col items-center gap-2">
                      <SimButton variant="accent" size="lg" onClick={finish}>
                        <FolderOpen aria-hidden /> Open folder <ArrowRight aria-hidden />
                      </SimButton>
                      <span className="text-[11.5px] text-lx-muted">Opening automatically…</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-10 text-center text-[11.5px] text-lx-muted">
        Generated from {ZH_COMPANY}&apos;s own brochure only. Nothing is published until you release it. ·{" "}
        <Link href={ZH_ROUTES.furrow} className="text-lx-ink/80 underline underline-offset-2 hover:text-lx-ink">
          Back to Furrow analysis
        </Link>
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 0–2 s: result first

function CoverStack({ roles, reduce }: { roles: ZhRole[]; reduce: boolean }) {
  const lead = roles[0]!;
  const behind = roles.slice(1, 3);
  return (
    <div className="relative mx-auto h-[250px] w-full max-w-[300px] sm:h-[270px] sm:max-w-[400px]">
      {behind.map((r, i) => (
        <motion.div
          key={r.id}
          aria-hidden
          initial={reduce ? false : { opacity: 0, rotate: 0, x: 0, y: 0 }}
          animate={{ opacity: 1, rotate: i === 0 ? -5 : 5, x: i === 0 ? -34 : 34, y: 10, transition: { duration: 0.8, ease: EASE, delay: 0.3 } }}
          className={cn("absolute inset-0 rounded-2xl border border-lx-line", i === 0 ? "bg-lx-cream" : "bg-[#FDE9DF]")}
        />
      ))}
      <motion.article
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1, transition: { duration: 0.6, ease: EASE } }}
        aria-label={`Finished brochure cover: ${ZH_COMPANY} for the ${lead.label}`}
        className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-lx-line bg-white shadow-[0_30px_60px_-30px_rgba(120,56,20,0.35)]"
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <span className="text-[12px] font-semibold tracking-[-0.01em] text-[#C23A14]">{ZH_COMPANY}</span>
          <RoleTag role={lead} />
        </div>
        <div className="flex flex-1 flex-col justify-center px-5">
          <p className="text-[10.5px] font-medium tracking-[0.08em] text-lx-muted uppercase">Interactive brochure · v1</p>
          <p className="mt-1.5 text-[22px] leading-[1.15] font-semibold tracking-[-0.02em] text-lx-ink sm:text-[24px]">The hospital, finally on one OS</p>
          <p className="mt-2 text-[12.5px] leading-snug text-lx-muted">{lead.lens}</p>
        </div>
        <div className="flex items-center gap-1.5 border-t border-lx-line bg-lx-canvas/70 px-5 py-2.5">
          {pageTitles(lead.id).map((p) => (
            <span key={p} className="h-1.5 flex-1 rounded-full bg-[#C23A14]/25" />
          ))}
          <span className="ml-2 text-[11px] text-lx-muted tabular-nums">{pageTitles(lead.id).length} pages</span>
        </div>
      </motion.article>
    </div>
  );
}

function RoleTag({ role }: { role: ZhRole }) {
  const { role: meta, tint } = roleTint(TINT_KEY[role.id]);
  const Icon = meta?.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", tint.bg, tint.ink)}>
      {Icon && <Icon className="size-3" aria-hidden />}
      {role.label}
    </span>
  );
}

// ------------------------------------------------------------------ 2–4 s: input

function InputBeat({ roles, keywords, t, reduce }: { roles: ZhRole[]; keywords: string[]; t: number; reduce: boolean }) {
  // Stakeholders arrive over the first ~0.6 s, keywords over the next ~1 s (same schedule with reduced motion).
  const kwStep = Math.min(110, 1000 / Math.max(1, keywords.length));
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-6">
      <div className="flex flex-wrap justify-center gap-2.5">
        {roles.map((r, i) => {
          const { role: meta, tint } = roleTint(TINT_KEY[r.id]);
          const Icon = meta?.icon;
          if (t < i * 180) return <span key={r.id} className="h-[60px] w-[184px]" aria-hidden />;
          return (
            <motion.div
              key={r.id}
              initial={reduce ? false : { opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: EASE } }}
              className="flex h-[60px] w-[184px] items-center gap-2.5 rounded-xl border border-lx-line bg-white px-3"
            >
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", tint.bg, tint.ink)} aria-hidden>
                {Icon && <Icon className="size-4" />}
              </span>
              <span className="text-[13.5px] font-semibold whitespace-nowrap text-lx-ink">{r.label}</span>
            </motion.div>
          );
        })}
      </div>
      <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Keywords">
        {keywords.map((k, i) =>
          t >= 600 + i * kwStep ? (
            <motion.li
              key={k}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } }}
              className="rounded-full bg-lx-cream px-2.5 py-1 text-[12.5px] font-medium text-lx-ink"
            >
              {k}
            </motion.li>
          ) : null,
        )}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ 4–8.5 s: process

function BuildCard({ role, keywords, t, reduce }: { role: ZhRole; keywords: string[]; t: number; reduce: boolean }) {
  const pages = pageTitles(role.id);
  const steps = ["Selecting passages", `Writing for ${role.label}`, "Linking evidence", "Fact check (numbers, claims)"];
  const p = Math.max(0, Math.min(1, t / CARD_SPAN));
  const built = Math.min(pages.length, Math.floor(p * 0.9 * (pages.length + 1)));
  const ticked = Math.min(steps.length, Math.floor(p * steps.length + 0.0001));
  const done = p >= 1;
  // This role's suggestions first, then any custom keywords; max three.
  const mine = [...keywords.filter((k) => role.keywords.includes(k)), ...keywords.filter((k) => !role.keywords.some((x) => x === k) && !isSuggested(k))].slice(0, 3);

  return (
    <article className={cn("flex flex-col rounded-xl border bg-white p-4 transition-colors", done ? "border-emerald-200" : "border-lx-line")} aria-label={`${ZH_COMPANY} for the ${role.label}`}>
      <div className="flex items-center justify-between gap-2">
        <RoleTag role={role} />
        {done ? (
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
            <Check className="size-3.5" aria-hidden /> Ready
          </span>
        ) : (
          <span className="text-[11.5px] text-lx-muted tabular-nums">
            {built}/{pages.length} pages
          </span>
        )}
      </div>
      <p className="mt-3 text-[14px] leading-snug font-semibold text-lx-ink">
        {ZH_COMPANY} for the {role.label}
      </p>

      {/* Pages building */}
      <ol className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }} aria-hidden>
        {pages.map((title, i) => (
          <li key={`${i}-${title}`} className="aspect-[3/4] overflow-hidden rounded-[5px] border border-lx-line bg-lx-canvas/60">
            {i < built && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}
                className="flex h-full flex-col gap-[3px] bg-white p-1.5"
              >
                <span className="h-[3px] w-3/4 rounded-full bg-[#C23A14]/50" />
                <span className="h-[2px] w-full rounded-full bg-lx-line" />
                <span className="h-[2px] w-5/6 rounded-full bg-lx-line" />
                <span className="h-[2px] w-2/3 rounded-full bg-lx-line" />
              </motion.div>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-1.5 h-4 truncate text-[11px] text-lx-muted">{done ? `${pages.length} pages · every block cited` : built > 0 ? pages[built - 1] : "Reading the source…"}</p>

      {/* Checklist */}
      <ul className="mt-3 space-y-1.5 border-t border-lx-line pt-3">
        {steps.map((s, i) => {
          const state = i < ticked ? "done" : i === ticked && t > 0 ? "active" : "pending";
          return (
            <li key={s} className="flex items-center gap-2 text-[12.5px]">
              <span
                aria-hidden
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-full",
                  state === "done" ? "bg-emerald-600 text-white" : state === "active" ? "text-lx-accent-ink" : "border border-lx-line",
                )}
              >
                {state === "done" ? <Check className="size-2.5" strokeWidth={3} /> : state === "active" ? <Loader2 className={cn("size-3.5", !reduce && "animate-spin")} /> : null}
              </span>
              <span className={cn(state === "pending" ? "text-lx-muted" : "text-lx-ink")}>{s}</span>
              <span className="sr-only">{state === "done" ? "done" : state === "active" ? "in progress" : "waiting"}</span>
            </li>
          );
        })}
      </ul>

      {mine.length > 0 && (
        <p className="mt-3 truncate text-[11px] text-lx-muted">
          Emphasising <span className="text-lx-ink/80">{mine.join(" · ")}</span>
        </p>
      )}
    </article>
  );
}

const SUGGESTED = new Set(Object.values(ZH_ROLE_BY_ID).flatMap((r) => r.keywords));
const isSuggested = (k: string) => SUGGESTED.has(k);
