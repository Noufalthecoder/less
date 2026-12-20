"use client";

import { Check, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useReduceMotion } from "@/components/home/motion";
import { ROLE_IDS, ROLE_LABEL } from "@/lib/sim/seed/stakeholders";
import { allVersions, useSimStore } from "@/lib/sim/store";
import { BROCHURE_ID } from "@/lib/sim/constants";
import { NW_FOLDER_ID, UPDATE_FETCH_MS, updateFor } from "@/lib/sim/updates";
import { ZH_FOLDER_ID } from "@/lib/sim/zenohosp/constants";
import { cn } from "@/lib/utils";

/** Where the ZenoHosp author lands after fetching: the document overview, with the New markers in the outline. */
export const ZH_UPDATES_RETURN = updateFor(ZH_FOLDER_ID)!.returnHref;

/**
 * /app/brochures/updates?folder=<id> — "Create new version".
 * Default: fetch new data, then back to the document overview (New markers in the outline).
 * `&step=generate` (SRM Hospitals): write the next version from the fetched data, then open the folder.
 */
export function FetchingUpdates() {
  const params = useSearchParams();
  const folderId = params?.get("folder") ?? ZH_FOLDER_ID;
  const generate = params?.get("step") === "generate" && folderId === NW_FOLDER_ID;
  const config = updateFor(folderId) ?? updateFor(ZH_FOLDER_ID)!;
  return generate ? <GenerateNext /> : <Fetch key={config.folderId} folderId={config.folderId} />;
}

function Fetch({ folderId }: { folderId: string }) {
  const config = updateFor(folderId)!;
  const router = useRouter();
  const zhFetch = useSimStore((s) => s.zhFetchUpdates);
  const nwFetch = useSimStore((s) => s.nwFetchUpdates);
  const onDone = useCallback(() => {
    if (folderId === NW_FOLDER_ID) nwFetch();
    else zhFetch();
    router.replace(config.returnHref);
  }, [folderId, nwFetch, zhFetch, router, config.returnHref]);
  const { t, step, finish } = useRun(config.steps.length, onDone);
  const reduce = useReduceMotion();

  const stepMs = UPDATE_FETCH_MS / (config.steps.length + 0.6);
  const found = Math.min(config.found.length, Math.max(0, Math.floor((t - stepMs * 1.2) / ((stepMs * 2) / config.found.length))));

  return (
    <LoaderCard
      title="Fetching new data"
      subtitle={`${config.source} → ${config.filename}`}
      steps={config.steps}
      step={step}
      t={t}
      onSkip={finish}
      footnote="Next: review what’s new in the document, then generate the new version."
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium tracking-[0.08em] text-lx-muted uppercase">New data found</span>
        <span className="text-[12px] text-lx-muted tabular-nums">
          {config.found.slice(0, found).reduce((n, f) => n + f.passages, 0)} passages · {found} sections
        </span>
      </div>
      <ul className="mt-2.5 min-h-[150px] space-y-1.5">
        {config.found.slice(0, found).map((f) => (
          <motion.li
            key={f.id}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2 rounded-lg bg-lx-canvas px-2.5 py-1.5 text-[13px]"
          >
            <NewBadge kind={f.kind} />
            <span className="min-w-0 flex-1 truncate text-lx-ink">{f.title}</span>
            <span className="text-[11.5px] text-lx-muted tabular-nums">
              +{f.passages} passage{f.passages === 1 ? "" : "s"}
            </span>
          </motion.li>
        ))}
      </ul>
    </LoaderCard>
  );
}

/** SRM Hospitals: write the next version (latest pages + "What's new"), then open the folder. */
function GenerateNext() {
  const router = useRouter();
  const apply = useSimStore((s) => s.nwApplyUpdate);
  const next = useSimStore((s) => (allVersions(s, BROCHURE_ID).at(-1)?.version ?? 0) + (s.nwUpdate?.appliedAt ? 0 : 1));
  const steps = [
    `Reading v${next - 1} and the new passages`,
    `Writing for ${ROLE_IDS.length} stakeholders`,
    "Adding a “What’s new” page",
    "Checking every figure against the source",
    `Saving the v${next} draft`,
  ];
  const onDone = useCallback(() => {
    apply();
    router.replace(`/app/brochures/folder/${NW_FOLDER_ID}`);
  }, [apply, router]);
  const { t, step, finish } = useRun(steps.length, onDone);
  const shown = Math.min(ROLE_IDS.length, Math.max(0, Math.floor((t / UPDATE_FETCH_MS) * (ROLE_IDS.length + 1))));

  return (
    <LoaderCard
      title={`Generating v${next}`}
      subtitle={`${updateFor(NW_FOLDER_ID)!.label} → SRM Hospitals proposal`}
      icon={<Sparkles className="size-[18px]" aria-hidden />}
      steps={steps}
      step={step}
      t={t}
      onSkip={finish}
      footnote={`Saved as a v${next} draft with a “What’s new” page. v${next - 1} stays live until you release.`}
    >
      <span className="text-[11px] font-medium tracking-[0.08em] text-lx-muted uppercase">Stakeholder paths</span>
      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        {ROLE_IDS.map((r, i) => (
          <li
            key={r}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] transition-colors",
              i < shown ? "bg-emerald-50 text-emerald-800" : "bg-lx-canvas text-lx-muted",
            )}
          >
            {i < shown ? <Check className="size-3" aria-hidden /> : <Loader2 className="size-3 animate-spin" aria-hidden />} {ROLE_LABEL[r]}
          </li>
        ))}
      </ul>
    </LoaderCard>
  );
}

/** Elapsed time and the active step; calls `onDone` once at the end (or on Skip). */
function useRun(stepCount: number, onDone: () => void) {
  const [t, setT] = useState(0);
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onDone();
  }, [onDone]);
  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => setT(Math.min(performance.now() - start, UPDATE_FETCH_MS)), 50);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (t >= UPDATE_FETCH_MS) finish();
  }, [t, finish]);
  const stepMs = UPDATE_FETCH_MS / (stepCount + 0.6);
  return { t, step: Math.min(Math.floor(t / stepMs), stepCount), finish };
}

function LoaderCard({
  title,
  subtitle,
  icon,
  steps,
  step,
  t,
  onSkip,
  footnote,
  children,
}: {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  steps: readonly string[];
  step: number;
  t: number;
  onSkip: () => void;
  footnote: string;
  children: React.ReactNode;
}) {
  const reduce = useReduceMotion();
  const pct = Math.round((t / UPDATE_FETCH_MS) * 100);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-[560px] flex-col justify-center py-10" data-testid="fetching-updates">
      <div className="rounded-2xl border border-lx-line bg-white p-6 shadow-[0_24px_60px_-32px_rgba(120,56,20,0.35)] sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lx-cream text-lx-accent-ink">
            {icon ?? <RefreshCw className={cn("size-[18px]", !reduce && step < steps.length && "animate-spin [animation-duration:1.6s]")} aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-lx-ink">
              {title}
              {step < steps.length && <span aria-hidden>…</span>}
            </h1>
            <p className="mt-0.5 truncate text-[13px] text-lx-muted">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="rounded text-[12.5px] text-lx-muted underline-offset-4 hover:text-lx-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
          >
            Skip
          </button>
        </div>

        <div className="mt-5 h-1 overflow-hidden rounded-full bg-lx-cream" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={title}>
          <div className="h-full rounded-full bg-lx-accent transition-[width] duration-100 ease-linear" style={{ width: `${pct}%` }} />
        </div>

        <ol className="mt-5 space-y-2.5" aria-live="polite">
          {steps.map((label, i) => {
            const state = i < step ? "done" : i === step ? "active" : "todo";
            return (
              <li key={label} className="flex items-center gap-2.5 text-[13.5px]">
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full",
                    state === "done" ? "bg-emerald-50 text-emerald-700" : state === "active" ? "text-lx-accent-ink" : "text-lx-muted/50",
                  )}
                  aria-hidden
                >
                  {state === "done" ? <Check className="size-3.5" /> : state === "active" ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
                </span>
                <span className={cn(state === "todo" ? "text-lx-muted/70" : "text-lx-ink", state === "done" && "text-lx-muted")}>
                  {label}
                  {state === "active" && "…"}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 border-t border-lx-line pt-4">{children}</div>
      </div>
      <p className="mt-4 text-center text-[12px] text-lx-muted">{footnote}</p>
    </div>
  );
}

/** "New" marker: solid for a new section, soft for new passages in an existing one. */
export function NewBadge({ kind, className }: { kind: "new" | "updated"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[18px] shrink-0 items-center rounded-full px-1.5 text-[10px] font-semibold tracking-[0.02em]",
        kind === "new" ? "bg-lx-accent text-white" : "bg-[#E7E9F0] text-lx-accent-ink",
        className,
      )}
      title={kind === "new" ? "New section" : "New passages in this section"}
    >
      New
    </span>
  );
}
