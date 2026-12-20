"use client";

import { Check, Loader2, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useReduceMotion } from "@/components/home/motion";
import { ZH_SOURCE_DOCUMENT } from "@/lib/sim/zenohosp/source";
import { useSimStore } from "@/lib/sim/store";
import { ZH_DOC_ID, ZH_FILENAME } from "@/lib/sim/zenohosp/constants";
import { ZH_UPDATE, ZH_UPDATE_CHUNKS, ZH_UPDATE_FETCH_MS, ZH_UPDATE_SECTIONS } from "@/lib/sim/zenohosp/updates";
import { cn } from "@/lib/utils";

const STEP_MS = ZH_UPDATE_FETCH_MS / (ZH_UPDATE.steps.length + 0.6);
/** Where the author lands: the document overview, with the New markers in the outline. */
export const ZH_UPDATES_RETURN = `/app/documents/${ZH_DOC_ID}?updates=1`;

const sectionTitle = (id: string) => ZH_SOURCE_DOCUMENT.sections.find((s) => s.id === id)?.title ?? "Patient app & WhatsApp";
const FOUND = Object.entries(ZH_UPDATE_SECTIONS).map(([id, kind]) => ({
  id,
  kind,
  title: sectionTitle(id),
  passages: ZH_UPDATE_CHUNKS.filter((c) => c.sectionId === id).length,
}));

/** /app/brochures/updates — "Create new version": fetch the product update, then back to the document. */
export function FetchingUpdates() {
  const router = useRouter();
  const reduce = useReduceMotion();
  const fetchUpdates = useSimStore((s) => s.zhFetchUpdates);
  const [t, setT] = useState(0);
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    fetchUpdates();
    router.replace(ZH_UPDATES_RETURN);
  }, [fetchUpdates, router]);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => setT(Math.min(performance.now() - start, ZH_UPDATE_FETCH_MS)), 50);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (t >= ZH_UPDATE_FETCH_MS) finish();
  }, [t, finish]);

  const step = Math.min(Math.floor(t / STEP_MS), ZH_UPDATE.steps.length);
  const found = Math.min(FOUND.length, Math.max(0, Math.floor((t - STEP_MS * 1.2) / ((STEP_MS * 2) / FOUND.length))));
  const pct = Math.round((t / ZH_UPDATE_FETCH_MS) * 100);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-[560px] flex-col justify-center py-10" data-testid="fetching-updates">
      <div className="rounded-2xl border border-lx-line bg-white p-6 shadow-[0_24px_60px_-32px_rgba(120,56,20,0.35)] sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lx-cream text-lx-accent-ink">
            <RefreshCw className={cn("size-[18px]", !reduce && step < ZH_UPDATE.steps.length && "animate-spin [animation-duration:1.6s]")} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-lx-ink">Fetching updates</h1>
            <p className="mt-0.5 text-[13px] text-lx-muted">
              {ZH_UPDATE.source} → {ZH_FILENAME}
            </p>
          </div>
          <button type="button" onClick={finish} className="rounded text-[12.5px] text-lx-muted underline-offset-4 hover:text-lx-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40">
            Skip
          </button>
        </div>

        <div className="mt-5 h-1 overflow-hidden rounded-full bg-lx-cream" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Fetching updates">
          <div className="h-full rounded-full bg-lx-accent transition-[width] duration-100 ease-linear" style={{ width: `${pct}%` }} />
        </div>

        <ol className="mt-5 space-y-2.5" aria-live="polite">
          {ZH_UPDATE.steps.map((label, i) => {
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
                <span className={cn(state === "todo" ? "text-lx-muted/70" : "text-lx-ink", state === "done" && "text-lx-muted")}>{label}</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 border-t border-lx-line pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium tracking-[0.08em] text-lx-muted uppercase">Changes found</span>
            <span className="text-[12px] text-lx-muted tabular-nums">
              {FOUND.slice(0, found).reduce((n, f) => n + f.passages, 0)} passages · {found} sections
            </span>
          </div>
          <ul className="mt-2.5 min-h-[150px] space-y-1.5">
            {FOUND.slice(0, found).map((f) => (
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
        </div>
      </div>
      <p className="mt-4 text-center text-[12px] text-lx-muted">Next: review what changed in the document, then generate v2.</p>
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
