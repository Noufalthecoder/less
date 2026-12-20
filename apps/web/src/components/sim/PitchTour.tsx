"use client";

/**
 * Presenter control for the pitch. A discreet bottom-right pill ("Tour 3/9 · ← →") that walks the
 * blueprint loop defined in `@/lib/sim/tour`. State lives in the sim store so it survives navigation
 * between /app and the reader. Keyboard while active: ← / → step, Esc closes.
 * Mounted by the /app shell and the /b layout. `showWhenInactive={false}` hides the start button
 * (used in the reader so a shared link looks clean).
 */
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Presentation, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useReduceMotion } from "@/components/home/motion";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { useSimHydrated, useSimStore } from "@/lib/sim/store";
import { TOUR_STEPS } from "@/lib/sim/tour";
import { cn } from "@/lib/utils";

const pathOf = (route: string) => route.split("?")[0]!;

function isTyping(el: Element | null) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (el as HTMLElement).isContentEditable;
}

export function PitchTour({ showWhenInactive = true }: { showWhenInactive?: boolean }) {
  const hydrated = useSimHydrated();
  const tour = useSimStore((s) => s.tour);
  const { startTour, stopTour, setTourStep, setTourCardOpen } = useSimStore.getState();
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useReduceMotion();
  const total = TOUR_STEPS.length;
  const step = TOUR_STEPS[Math.min(tour.step, total - 1)]!;

  const go = React.useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(total - 1, i));
      setTourStep(next);
      const target = TOUR_STEPS[next]!;
      router.push(target.route);
    },
    [router, setTourStep, total],
  );

  React.useEffect(() => {
    if (!tour.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement)) return;
      if (document.querySelector("[role=dialog][data-state=open]")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(tour.step + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(tour.step - 1);
      } else if (e.key === "Escape") {
        stopTour();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tour.active, tour.step, go, stopTour]);

  if (!hydrated) return null;
  if (!tour.active && !showWhenInactive) return null;

  const offRoute = tour.active && pathname !== pathOf(step.route);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[45] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 print:hidden">
      <AnimatePresence>
        {tour.active && tour.cardOpen && (
          <motion.section
            key={step.id}
            aria-label="Talking point"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-auto w-[340px] max-w-full rounded-xl border border-lx-line bg-white p-4 shadow-[0_12px_40px_-16px_rgba(10,37,64,0.3)]"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-lx-accent-ink">
                Step {tour.step + 1} of {total}
              </span>
              <button
                type="button"
                onClick={() => setTourCardOpen(false)}
                className="grid size-6 place-items-center rounded-md text-lx-muted hover:bg-lx-canvas hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
                aria-label="Collapse talking point"
              >
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
            </div>
            <h2 className="text-sm font-semibold text-lx-ink">{step.title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-lx-muted">{step.talkingPoint}</p>
            {offRoute && (
              <button type="button" onClick={() => router.push(step.route)} className="mt-2 text-[12px] font-medium text-lx-accent-ink hover:underline">
                Go to this step&apos;s screen →
              </button>
            )}
            <ol className="mt-3 flex gap-1" aria-label="Tour steps">
              {TOUR_STEPS.map((s, i) => (
                <li key={s.id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Step ${i + 1}: ${s.title}`}
                    aria-current={i === tour.step ? "step" : undefined}
                    className={cn("block h-1 w-full rounded-full transition-colors", i <= tour.step ? "bg-lx-accent" : "bg-lx-line hover:bg-lx-coral")}
                  />
                </li>
              ))}
            </ol>
          </motion.section>
        )}
      </AnimatePresence>

      {tour.active ? (
        <div
          role="toolbar"
          aria-label="Presenter tour"
          className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-lx-line bg-white/95 p-1 text-[12.5px] shadow-[0_6px_24px_-12px_rgba(10,37,64,0.35)] backdrop-blur"
        >
          <button type="button" onClick={() => go(tour.step - 1)} disabled={tour.step === 0} aria-label="Previous step (←)" className="grid size-7 place-items-center rounded-full text-lx-ink hover:bg-lx-canvas disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setTourCardOpen(!tour.cardOpen)}
            aria-expanded={tour.cardOpen}
            className="flex items-center gap-1.5 rounded-full px-2 py-1 font-medium text-lx-ink hover:bg-lx-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
          >
            <span>
              Tour <span className="tabular-nums">{tour.step + 1}/{total}</span>
            </span>
            <span className="hidden text-lx-muted sm:inline">· ← →</span>
            {tour.cardOpen ? <ChevronDown className="size-3.5 text-lx-muted" aria-hidden /> : <ChevronUp className="size-3.5 text-lx-muted" aria-hidden />}
          </button>
          <button type="button" onClick={() => go(tour.step + 1)} disabled={tour.step === total - 1} aria-label="Next step (→)" className="grid size-7 place-items-center rounded-full text-lx-ink hover:bg-lx-canvas disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40">
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <span aria-hidden className="mx-0.5 h-4 w-px bg-lx-line" />
          <button type="button" onClick={stopTour} aria-label="End tour (Esc)" className="grid size-7 place-items-center rounded-full text-lx-muted hover:bg-lx-canvas hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40">
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            const here = TOUR_STEPS.findIndex((s) => pathOf(s.route) === pathname);
            startTour(Math.max(0, here));
            if (here < 0) router.push(TOUR_STEPS[0]!.route);
          }}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-lx-line bg-white/90 px-3 py-1.5 text-[12px] font-medium text-lx-muted shadow-[0_4px_16px_-10px_rgba(10,37,64,0.3)] backdrop-blur hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
        >
          <Presentation className="size-3.5" aria-hidden />
          Presenter tour
        </button>
      )}
    </div>
  );
}
