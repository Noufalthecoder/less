"use client";

import { ArrowLeft, ArrowRight, LayoutGrid, Maximize2, Minimize2, Pause, Play, RotateCcw, X } from "lucide-react";
import { AnimatePresence, motion, type MotionValue, useMotionValue, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import * as React from "react";
import { createPortal } from "react-dom";
import { useReduceMotion } from "@/components/home/motion";
import { MotionCanvas } from "@/components/motion/MotionCanvas";
import type { MotionSpec } from "@/components/motion/presets";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountUp, rise, STAGE_EASE, StageBlock, StageMetric, StageText, stagger, WordReveal } from "./StageBlocks";
import { citedPassages, slideParts, slideSeconds } from "./slides";

export interface PresenterProps {
  /** Brochure title, e.g. "ZenoHosp for the CEO". */
  title: string;
  /** Who it was written for, e.g. "CEO". */
  audience?: string;
  /** Where every claim comes from, e.g. "zenohosp-brochure.pdf". */
  sourceLabel: string;
  pages: Page[];
  /** Full-bleed WebGPU backdrop (see stageMotion). */
  backdrop: MotionSpec;
  /** Start playing on open (e.g. straight after generation). */
  autoplay?: boolean;
  /** The next stakeholder's brochure, offered on the closing slide. */
  upNext?: { label: string; href: string } | null;
  /** Label for leaving from the closing slide. */
  closeLabel?: string;
  /** Slide to open on (0-based). */
  initialIndex?: number;
  /**
   * Inline in a page rather than over it: fills its (sized) parent, no portal, no scroll lock, keys
   * only while focused, autoplay pauses off screen and loops. The expand button calls `onExpand`.
   */
  embedded?: boolean;
  onExpand?: (index: number) => void;
  onClose: () => void;
}

const btn =
  "grid size-9 place-items-center rounded-full bg-white/[0.08] text-white/85 ring-1 ring-white/15 backdrop-blur-md transition-colors ring-inset hover:bg-white/[0.16] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5fd4e4]";

/**
 * Present mode: the brochure as a full-screen, dark, cinematic slideshow. One page per slide over a
 * live WebGPU backdrop that drifts like a camera between slides, then a closing slide. Keyboard
 * (← → Space Home End, P play, G overview, F full screen, Esc), swipe and autoplay. Content is
 * exactly the brochure's cited blocks; motion is decoration only and calms down for reduced motion.
 */
export function Presenter({
  title,
  audience,
  sourceLabel,
  pages,
  backdrop,
  autoplay = false,
  upNext,
  closeLabel = "Back to the brochure",
  initialIndex = 0,
  embedded = false,
  onExpand,
  onClose,
}: PresenterProps) {
  const reduce = useReduceMotion();
  const total = pages.length + 1; // + closing slide
  const [[index, dir], setSlide] = React.useState<[number, 1 | -1]>(() => [Math.min(Math.max(initialIndex, 0), total - 1), 1]);
  // Embedded: only advance while someone can see it.
  const [onScreen, setOnScreen] = React.useState(!embedded);
  const [playing, setPlaying] = React.useState(autoplay);
  const [overview, setOverview] = React.useState(false);
  const [full, setFull] = React.useState(false);
  const progress = useMotionValue(0);
  const root = React.useRef<HTMLDivElement>(null);

  const go = React.useCallback(
    (to: number) => {
      const next = Math.min(Math.max(to, 0), total - 1);
      setSlide(([cur]) => (next === cur ? [cur, 1] : [next, next > cur ? 1 : -1]));
      setOverview(false);
    },
    [total],
  );
  const next = React.useCallback(() => setSlide(([cur]) => (cur >= total - 1 ? [cur, 1] : [cur + 1, 1])), [total]);
  const prev = React.useCallback(() => setSlide(([cur]) => (cur <= 0 ? [cur, -1] : [cur - 1, -1])), []);

  React.useEffect(() => {
    const el = root.current;
    if (!embedded || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOnScreen(!!e && e.intersectionRatio > 0.35), { threshold: [0, 0.35, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, [embedded]);

  // Autoplay: fill the current segment, then advance. Full screen stops on the closing slide; embedded loops.
  React.useEffect(() => {
    progress.set(0);
    if (!playing || overview || !onScreen) return;
    if (index >= total - 1) {
      if (!embedded) return;
      const t = window.setTimeout(() => setSlide([0, 1]), 7000);
      return () => window.clearTimeout(t);
    }
    const ms = slideSeconds(pages[index]) * 1000;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min((now - t0) / ms, 1);
      progress.set(k);
      if (k >= 1) {
        if (index + 1 >= total - 1 && !embedded) setPlaying(false); // the closing slide waits for the presenter
        next();
      }
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, playing, overview, onScreen, embedded, total, pages, next, progress]);

  // Keyboard: the whole window when full screen; only while focused when embedded.
  const onKey = (e: KeyboardEvent | React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === "Escape") {
      if (overview) {
        e.preventDefault();
        setOverview(false);
      } else if (!embedded) {
        e.preventDefault();
        onClose();
      }
    } else if (k === "ArrowRight" || k === "PageDown" || (k === " " && !(e.target as HTMLElement).closest("button,a"))) {
      e.preventDefault();
      next();
    } else if (k === "ArrowLeft" || k === "PageUp") {
      e.preventDefault();
      prev();
    } else if (k === "Home") go(0);
    else if (k === "End") go(total - 1);
    else if (k === "p" || k === "P" || k === "k") setPlaying((p) => !p);
    else if (k === "g" || k === "G" || k === "o") setOverview((o) => !o);
    else if (k === "f" || k === "F") expand();
  };
  const keyRef = React.useRef(onKey);
  React.useEffect(() => {
    keyRef.current = onKey;
  });
  React.useEffect(() => {
    if (embedded) return;
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [embedded]);

  // Own the screen while open: lock scroll, take focus, give it back on close.
  React.useEffect(() => {
    if (embedded) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.focus();
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      before?.focus?.();
    };
  }, [embedded]);

  function expand() {
    if (embedded) onExpand?.(index);
    else void toggleFull();
  }

  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      /* not allowed here (e.g. iframe): stay windowed */
    }
  }

  // Pointer parallax: the stage leans a little toward the cursor.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });
  const nearX = useTransform(sx, (v) => v * -10);
  const nearY = useTransform(sy, (v) => v * -8);
  const farX = useTransform(sx, (v) => v * -26);
  const farY = useTransform(sy, (v) => v * -18);

  // Swipe.
  const swipe = React.useRef<{ x: number; y: number } | null>(null);

  const slideTitle = index < pages.length ? (pages[index]?.title ?? "") : "Closing";

  const ui = (
    <div
      ref={root}
      role={embedded ? "region" : "dialog"}
      aria-modal={embedded ? undefined : "true"}
      aria-roledescription={embedded ? "slideshow" : undefined}
      aria-label={embedded ? `${title}, as a slideshow` : `Presenting ${title}`}
      tabIndex={embedded ? 0 : -1}
      data-testid={embedded ? "slideshow-preview" : "presenter"}
      onKeyDown={embedded ? onKey : undefined}
      className={cn(
        "overflow-hidden bg-[#050c16] text-white outline-none [container-type:size] selection:bg-[#3cc6d9]/30",
        embedded ? "absolute inset-0 focus-visible:ring-2 focus-visible:ring-[#5fd4e4] focus-visible:ring-inset" : "fixed inset-0 z-[100]",
      )}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) {
          if (dx < 0) next();
          else prev();
        }
      }}
    >
      {/* ---------------------------------------------------------------- backdrop: a camera drifting over the field */}
      <motion.div aria-hidden className="absolute -inset-[12%]" style={reduce ? undefined : { x: farX, y: farY }}>
        <motion.div
          className="size-full"
          animate={reduce ? undefined : { x: `${(index % 3) * -2.5}%`, y: `${(index % 2) * -3}%`, scale: 1 + (index % 4) * 0.035, rotate: index % 2 ? -1.2 : 0.8 }}
          transition={{ duration: 2.4, ease: STAGE_EASE }}
        >
          <MotionCanvas spec={backdrop} className="size-full" />
        </motion.div>
      </motion.div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_40%,transparent_0%,rgb(5_12_22/0.55)_60%,rgb(5_12_22/0.92)_100%)]"
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#050c16]/80 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050c16]/90 to-transparent" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-overlay [background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22160%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%222%22/></filter><rect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22/></svg>')]"
      />

      {/* ---------------------------------------------------------------- top bar */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center gap-3 px-4 pt-4 @2xl:px-8 @2xl:pt-6">
        <span className="text-[15px] font-semibold tracking-tight">
          LESS<span className="text-[#3cc6d9]">.</span>
        </span>
        <span aria-hidden className="h-4 w-px bg-white/20" />
        <p className="min-w-0 truncate text-[13px] text-white/70">
          {title}
          {audience && <span className="ml-2 hidden rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80 ring-1 ring-white/15 ring-inset @2xl:inline">For the {audience}</span>}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <span className="mr-1 hidden font-mono text-[12px] text-white/60 tabular-nums @2xl:inline" aria-hidden>
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <button type="button" className={btn} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"} aria-pressed={playing}>
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
          <button type="button" className={btn} onClick={() => setOverview((o) => !o)} aria-label="All slides" aria-pressed={overview}>
            <LayoutGrid className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(btn, !embedded && "hidden @2xl:grid")}
            onClick={expand}
            aria-label={embedded ? "Present full screen" : full ? "Exit full screen" : "Full screen"}
          >
            {full ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
          </button>
          {!embedded && (
            <button type="button" className={btn} onClick={onClose} aria-label="Close presentation">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </header>

      <p className="sr-only" aria-live="polite">
        Slide {index + 1} of {total}: {slideTitle}
      </p>

      {/* ---------------------------------------------------------------- slides */}
      <motion.main className="absolute inset-0 z-10" style={reduce ? undefined : { x: nearX, y: nearY }}>
        <AnimatePresence initial={!reduce} custom={dir} mode="popLayout">
          <motion.section
            key={index}
            custom={dir}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${total}`}
            className="absolute inset-0 overflow-y-auto px-5 pt-20 pb-28 @2xl:px-10 @2xl:pt-24 @5xl:px-16"
            variants={{
              enter: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * 90, scale: 0.97, filter: "blur(14px)" }),
              center: { opacity: 1, x: 0, scale: 1, filter: "blur(0px)" },
              exit: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * -70, scale: 1.02, filter: "blur(10px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0.2 : 0.75, ease: STAGE_EASE }}
          >
            {index < pages.length ? (
              <PageSlide page={pages[index]!} index={index} audience={audience} reduce={reduce} farX={farX} farY={farY} />
            ) : (
              <ClosingSlide
                title={title}
                pages={pages}
                sourceLabel={sourceLabel}
                reduce={reduce}
                upNext={upNext}
                closeLabel={embedded ? null : closeLabel}
                onReplay={() => {
                  go(0);
                  setPlaying(true);
                }}
                onClose={onClose}
              />
            )}
          </motion.section>
        </AnimatePresence>
      </motion.main>

      {/* ---------------------------------------------------------------- bottom: progress + nav */}
      <footer className="absolute inset-x-0 bottom-0 z-20 px-4 pb-4 @2xl:px-8 @2xl:pb-6">
        <div className="flex items-end gap-4">
          <ol className="flex flex-1 gap-1.5" aria-label="Slides">
            {Array.from({ length: total }, (_, i) => (
              <li key={i} className="flex-1">
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Go to slide ${i + 1}: ${i < pages.length ? pages[i]?.title : "Closing"}`}
                  aria-current={i === index ? "step" : undefined}
                  className="group block w-full py-2 focus-visible:outline-none"
                >
                  <span className="relative block h-[3px] overflow-hidden rounded-full bg-white/15 transition-[height] group-hover:h-[5px] group-focus-visible:ring-2 group-focus-visible:ring-[#5fd4e4]">
                    {i < index && <span className="absolute inset-0 bg-white/80" />}
                    {i === index && (
                      <motion.span
                        className="absolute inset-0 origin-left bg-gradient-to-r from-[#3cc6d9] to-white"
                        style={{ scaleX: playing ? progress : 1 }}
                      />
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="flex shrink-0 gap-2">
            <button type="button" className={btn} onClick={prev} disabled={index === 0} aria-label="Previous slide">
              <ArrowLeft className="size-4" aria-hidden />
            </button>
            <button type="button" className={cn(btn, "bg-white text-[#050c16] hover:bg-white/90 hover:text-[#050c16]")} onClick={next} disabled={index === total - 1} aria-label="Next slide">
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <p className="mt-1 hidden text-[11px] text-white/40 @5xl:block" aria-hidden>
          ← → to move · P play · G all slides · F full screen · Esc close
        </p>
      </footer>

      {/* ---------------------------------------------------------------- overview grid */}
      <AnimatePresence>
        {overview && (
          <motion.div
            className="absolute inset-0 z-[15] overflow-y-auto bg-[#050c16]/80 px-5 pt-24 pb-28 backdrop-blur-xl @2xl:px-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <motion.ol className="mx-auto grid max-w-6xl grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3" variants={stagger(0.05, 0.04)} initial="hidden" animate="show">
              {[...pages.map((p) => p.title), "Closing"].map((t, i) => (
                <motion.li key={i} variants={rise}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-current={i === index ? "step" : undefined}
                    className={cn(
                      "group relative flex aspect-[16/9] w-full flex-col justify-between overflow-hidden rounded-2xl bg-white/[0.05] p-5 text-left ring-1 ring-white/12 transition ring-inset hover:-translate-y-0.5 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5fd4e4]",
                      i === index && "ring-2 ring-[#3cc6d9]",
                    )}
                  >
                    <span aria-hidden className="pointer-events-none absolute -right-2 -bottom-6 font-semibold text-white/[0.06] [font-size:7rem] leading-none tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="font-mono text-[11px] text-[#5fd4e4]">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-[17px] font-medium leading-snug text-white">{t}</span>
                  </button>
                </motion.li>
              ))}
            </motion.ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return embedded ? ui : createPortal(ui, document.body);
}

type MV = MotionValue<number>;

function PageSlide({ page, index, audience, reduce, farX, farY }: { page: Page; index: number; audience?: string; reduce: boolean; farX: MV; farY: MV }) {
  const { title, lede, metrics, rest } = slideParts(page);
  const cover = index === 0;
  const numeral = String(index + 1).padStart(2, "0");

  if (cover) {
    return (
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center gap-8 py-4 @5xl:gap-[min(2.5rem,4cqh)]">
        <motion.div variants={stagger(0.1)} initial="hidden" animate="show" className="max-w-4xl">
          <motion.p variants={rise} className="flex items-center gap-3 text-[12px] font-medium tracking-[0.2em] text-[#8be3ee] uppercase">
            <span className="h-px w-10 bg-[#3cc6d9]" aria-hidden />
            {audience ? `Written for the ${audience}` : page.title}
          </motion.p>
          <h2 className="mt-6 font-semibold tracking-[-0.035em] text-white [font-size:clamp(2.4rem,min(7cqw,10.5cqh),6.5rem)] leading-[0.98]">
            <WordReveal text={title} reduce={reduce} delay={0.15} />
          </h2>
          {lede && <StageText block={lede} className="mt-[min(1.75rem,3cqh)] max-w-2xl" />}
        </motion.div>
        {metrics.length > 0 && (
          <motion.div variants={stagger(0.55, 0.12)} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {metrics.map((m, i) => (
              <StageMetric key={m.id} block={m} index={i} reduce={reduce} />
            ))}
          </motion.div>
        )}
        {rest.length > 0 && (
          <motion.div variants={stagger(0.8)} initial="hidden" animate="show" className="max-w-3xl space-y-6">
            {rest.map((b) => (
              <StageBlock key={b.id} block={b} reduce={reduce} />
            ))}
          </motion.div>
        )}
      </div>
    );
  }

  return (
    <div className="relative mx-auto grid min-h-full max-w-6xl grid-cols-1 content-center gap-10 py-6 @5xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @5xl:gap-16">
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -top-16 -left-4 font-semibold tracking-tighter text-transparent [-webkit-text-stroke:1px_rgb(255_255_255/0.08)] [font-size:clamp(9rem,22cqw,20rem)] leading-none select-none @5xl:-left-10"
        style={reduce ? undefined : { x: farX, y: farY }}
        initial={reduce ? false : { opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, ease: STAGE_EASE }}
      >
        {numeral}
      </motion.span>
      <motion.div variants={stagger(0.1)} initial="hidden" animate="show" className="relative @5xl:sticky @5xl:top-0 @5xl:self-center">
        <motion.p variants={rise} className="flex items-center gap-3 text-[12px] font-medium tracking-[0.2em] text-[#8be3ee] uppercase">
          <span className="font-mono">{numeral}</span>
          <span className="h-px w-8 bg-[#3cc6d9]" aria-hidden />
          <span className="truncate">{page.title}</span>
        </motion.p>
        <h2 className="mt-5 font-semibold tracking-[-0.03em] text-white [font-size:clamp(2rem,min(4.4cqw,8cqh),4rem)] leading-[1.02]">
          <WordReveal text={title} reduce={reduce} delay={0.12} />
        </h2>
        {lede && <StageText block={lede} className="mt-6" />}
      </motion.div>
      <motion.div variants={stagger(0.45, 0.1)} initial="hidden" animate="show" className="relative space-y-6">
        {metrics.length > 0 && (
          <motion.div variants={stagger(0, 0.1)} className={cn("grid gap-4", metrics.length > 1 && "@2xl:grid-cols-2")}>
            {metrics.map((m, i) => (
              <StageMetric key={m.id} block={m} index={i} reduce={reduce} />
            ))}
          </motion.div>
        )}
        {rest.map((b) => (
          <StageBlock key={b.id} block={b} reduce={reduce} />
        ))}
      </motion.div>
    </div>
  );
}

function ClosingSlide({
  title,
  pages,
  sourceLabel,
  reduce,
  upNext,
  closeLabel,
  onReplay,
  onClose,
}: {
  title: string;
  pages: Page[];
  sourceLabel: string;
  reduce: boolean;
  upNext?: { label: string; href: string } | null;
  closeLabel: string | null;
  onReplay: () => void;
  onClose: () => void;
}) {
  const blocks = pages.reduce((n, p) => n + p.blocks.length, 0);
  const stats = [
    { label: "Pages", value: String(pages.length) },
    { label: "Blocks", value: String(blocks) },
    { label: "Cited passages", value: String(citedPassages(pages)) },
  ];
  return (
    <div className="mx-auto flex min-h-full max-w-5xl flex-col items-start justify-center gap-10 py-6">
      <motion.div variants={stagger(0.1)} initial="hidden" animate="show">
        <motion.p variants={rise} className="flex items-center gap-3 text-[12px] font-medium tracking-[0.2em] text-[#8be3ee] uppercase">
          <span className="h-px w-10 bg-[#3cc6d9]" aria-hidden /> {title}
        </motion.p>
        <h2 className="mt-6 font-semibold tracking-[-0.035em] text-white [font-size:clamp(2.4rem,6cqw,5.5rem)] leading-[1]">
          <WordReveal text="Every word, traced to the source." reduce={reduce} delay={0.15} />
        </h2>
        <motion.p variants={rise} className="mt-6 max-w-xl text-[clamp(1rem,1.4cqw,1.2rem)] leading-relaxed text-white/70">
          Each block in this brochure cites <span className="text-white">{sourceLabel}</span>. Nothing was added that the document does not say.
        </motion.p>
      </motion.div>
      <motion.dl variants={stagger(0.5, 0.12)} initial="hidden" animate="show" className="grid w-full grid-cols-3 gap-3 @2xl:gap-4">
        {stats.map((s, i) => (
          <motion.div key={s.label} variants={rise} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/12 backdrop-blur-md ring-inset @2xl:p-6">
            <dt className="text-[11px] font-medium tracking-[0.14em] text-white/55 uppercase">{s.label}</dt>
            <dd className="mt-2 font-semibold text-white tabular-nums [font-size:clamp(1.8rem,4cqw,3.25rem)] leading-none">
              <CountUp value={s.value} reduce={reduce} delay={0.7 + i * 0.12} />
            </dd>
          </motion.div>
        ))}
      </motion.dl>
      <motion.div variants={stagger(0.9, 0.08)} initial="hidden" animate="show" className="flex flex-wrap items-center gap-3">
        {upNext && (
          <motion.div variants={rise}>
            <Link
              href={upNext.href}
              className="group inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-[#050c16] transition hover:bg-[#d6f0f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5fd4e4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050c16]"
            >
              Up next: {upNext.label}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </motion.div>
        )}
        <motion.button
          variants={rise}
          type="button"
          onClick={onReplay}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-white/[0.08] px-5 text-[14px] font-medium text-white ring-1 ring-white/20 backdrop-blur-md ring-inset hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5fd4e4]"
        >
          <RotateCcw className="size-4" aria-hidden /> Play again
        </motion.button>
        {closeLabel && <motion.button
          variants={rise}
          type="button"
          onClick={onClose}
          className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5fd4e4]"
        >
          {closeLabel}
        </motion.button>}
      </motion.div>
    </div>
  );
}
