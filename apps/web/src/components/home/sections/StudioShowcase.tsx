"use client";

import { AnimatePresence, motion, useInView, useScroll, useTransform } from "motion/react";
import { BarChart3, Check, ChevronRight, Eye, FileText, GripVertical, Lock, Sparkles, Wand2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { EASE, Eyebrow, Glow, Reveal, SplitHeadline } from "../motion";
import { SAMPLE_FACTS } from "./parts/facts";
import { useLiveLoop, useReduceMotion } from "./parts/hooks";
import { CONTAINER, HEADLINE, MonoTag, SkeletonLines, WindowFrame } from "./parts/primitives";

const OUTLINE = [
  { page: "01", title: "Executive summary", sections: [] as string[] },
  { page: "02", title: "The challenge", sections: [] },
  { page: "03", title: "Commercials", sections: ["Pricing", "Return on investment", "Terms"] },
  { page: "04", title: "Implementation", sections: [] },
  { page: "05", title: "Security", sections: [] },
];

export function StudioShowcase() {
  const frameRef = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [14, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [0.94, 1]);
  const [liveRef, live] = useLiveLoop<HTMLDivElement>();

  return (
    <section
      id="studio"
      aria-labelledby="studio-title"
      className="relative bg-gradient-to-b from-lx-cream/50 via-white to-lx-canvas pt-28 pb-20 md:pt-40 md:pb-28"
    >
      <Glow className="top-[30%] left-1/2 h-[700px] w-[900px] -translate-x-1/2" color="rgba(255,214,140,0.35)" />
      <div className={CONTAINER}>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 lg:col-start-1">
            <Eyebrow index="03">Studio</Eyebrow>
            <div id="studio-title">
              <SplitHeadline lines={["From static pages", "to living experiences."]} className={HEADLINE} />
            </div>
          </div>
          <Reveal className="self-end lg:col-span-4 lg:col-start-9 lg:pb-3" delay={0.15}>
            <p className="max-w-md text-lg leading-relaxed text-lx-muted">
              Create, customize, and publish interactive content without losing the source of truth.
            </p>
          </Reveal>
        </div>

        <div ref={liveRef} className="relative mt-16 md:mt-24 [perspective:2000px]">

          <motion.div ref={frameRef} style={{ rotateX, scale, transformOrigin: "50% 0%" }} className="mx-auto max-w-[1180px]">
            <WindowFrame url="studio.less.app / enterprise-saas-proposal" bodyClassName="grid lg:grid-cols-[210px_1fr_300px] md:grid-cols-[1fr_280px]">
              <EditorOutline />
              <EditorCanvas live={live} reduce={reduce} />
              <AiPanel live={live} reduce={reduce} />
            </WindowFrame>
          </motion.div>

          {/* annotation callouts */}
          <ol className="mx-auto mt-10 grid max-w-[1180px] gap-8 sm:grid-cols-3" aria-label="Studio highlights">
            {[
              ["Outline", "Pages and sections mirror your source document, in order."],
              ["Locked blocks", "Prices, dates and commitments can’t drift from the source."],
              ["Grounded AI", "Rewrite for any reader — every figure is checked and preserved."],
            ].map(([label, text], i) => (
              <Reveal as="li" key={label} delay={i * 0.08} className="relative pl-5">
                <span aria-hidden className="absolute top-0 left-0 h-full w-px bg-gradient-to-b from-lx-accent/60 to-lx-accent/0" />
                <span aria-hidden className="absolute -top-1 -left-[3px] size-[7px] rounded-full bg-lx-accent" />
                <MonoTag className="text-lx-accent-ink">{String(i + 1).padStart(2, "0")} · {label}</MonoTag>
                <p className="mt-2.5 max-w-xs text-[15px] leading-relaxed text-lx-muted">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function EditorOutline() {
  return (
    <nav aria-label="Document outline (illustration)" className="hidden border-r border-lx-line/80 bg-lx-canvas/60 p-4 lg:block">
      <MonoTag>Pages</MonoTag>
      <ol className="mt-4 space-y-1">
        {OUTLINE.map((p) => {
          const active = p.page === "03";
          return (
            <li key={p.page}>
              <div className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px]", active ? "bg-white text-lx-ink shadow-[0_0_0_1px_rgba(240,230,210,1)]" : "text-lx-muted")}>
                <span className="font-mono text-[10px] text-lx-coral">{p.page}</span>
                <span className="truncate">{p.title}</span>
                {active && <ChevronRight className="ml-auto size-3 text-lx-accent" aria-hidden />}
              </div>
              {p.sections.length > 0 && (
                <ul className="mt-1 ml-5 space-y-0.5 border-l border-lx-line pl-3">
                  {p.sections.map((s, i) => (
                    <li key={s} className={cn("py-1 text-[11.5px]", i === 0 ? "font-medium text-lx-accent-ink" : "text-lx-muted")}>
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-8 rounded-xl bg-white p-3 shadow-[0_0_0_1px_rgba(240,230,210,1)]">
        <MonoTag>Source</MonoTag>
        <div className="mt-2 flex items-center gap-2 text-[11.5px] text-lx-ink">
          <FileText className="size-3.5 text-lx-accent" aria-hidden />
          proposal_v3.pdf
        </div>
        <p className="mt-1 font-mono text-[10px] text-[#B23A12]">in sync · 14 pages</p>
      </div>
    </nav>
  );
}

function EditorCanvas({ live, reduce }: { live: boolean; reduce: boolean }) {
  return (
    <div className="relative bg-[radial-gradient(circle_at_1px_1px,rgba(10,37,64,0.07)_1px,transparent_0)] [background-size:18px_18px] p-5 sm:p-8 md:p-10">
      <div className="mx-auto max-w-[560px] space-y-4">
        {/* selected heading block */}
        <div className="relative rounded-xl p-3 ring-[1.5px] ring-lx-accent-bright">
          {[["-top-1 -left-1"], ["-top-1 -right-1"], ["-bottom-1 -left-1"], ["-bottom-1 -right-1"]].map(([c]) => (
            <span key={c} aria-hidden className={cn("absolute size-2 rounded-[2px] border border-lx-accent-bright bg-white", c)} />
          ))}
          <span className="absolute -top-6 left-0 rounded-md bg-lx-accent px-1.5 py-0.5 font-mono text-[9.5px] text-white">Heading · editing</span>
          <p className="text-2xl leading-tight font-semibold tracking-[-0.03em] text-lx-ink sm:text-[28px]">
            What you invest, and what it returns
            <motion.span
              aria-hidden
              className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[0.12em] bg-lx-accent"
              animate={live ? { opacity: [1, 1, 0, 0] } : { opacity: 1 }}
              transition={{ duration: 1.1, repeat: Infinity, times: [0, 0.5, 0.5, 1] }}
            />
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1.3fr_1fr]">
          {/* chart block */}
          <div className="rounded-xl bg-white p-4 shadow-[0_0_0_1px_rgba(240,230,210,1)]">
            <div className="flex items-center justify-between">
              <MonoTag>Chart</MonoTag>
              <BarChart3 className="size-3.5 text-lx-muted" aria-hidden />
            </div>
            <ChartBars reduce={reduce} />
          </div>
          {/* image block (drawn) */}
          <div className="relative overflow-hidden rounded-xl shadow-[0_0_0_1px_rgba(240,230,210,1)]">
            <div className="absolute inset-0 bg-[linear-gradient(135deg,#FFF4D9_0%,#FFD9CC_55%,#FFE7D6_100%)]" />
            <div className="absolute -bottom-10 -left-6 size-36 rounded-full bg-white/50 blur-xl" />
            <div className="absolute top-5 right-6 size-10 rounded-full bg-white/80" />
            <svg viewBox="0 0 160 110" className="relative h-full min-h-[120px] w-full" aria-hidden preserveAspectRatio="none">
              <path d="M0 90 C 40 60, 70 80, 100 58 S 150 50, 160 44 L160 110 L0 110Z" fill="#8B8BF5" fillOpacity=".35" />
              <path d="M0 100 C 50 82, 90 96, 160 74 L160 110 L0 110Z" fill="#5B5BD6" fillOpacity=".45" />
            </svg>
            <MonoTag className="absolute bottom-2 left-3 text-white">Image</MonoTag>
          </div>
        </div>

        {/* locked pricing block */}
        <div className="relative rounded-xl bg-lx-cream/60 p-4 shadow-[0_0_0_1px_rgba(235,80,39,0.15)]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Lock className="size-3.5 text-lx-accent" aria-hidden />
              <MonoTag className="text-lx-accent-ink">Pricing · locked to source</MonoTag>
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[9.5px] text-lx-muted">p.7</span>
          </div>
          <div className="mt-3 grid gap-2 text-[13.5px] sm:grid-cols-2">
            <span className="font-semibold text-lx-ink">{SAMPLE_FACTS.licence.value}</span>
            <span className="font-semibold text-lx-ink">{SAMPLE_FACTS.implementation.value}</span>
          </div>
        </div>

        {/* draggable text block (looping) */}
        <div className="relative">
          <motion.div
            className="relative z-10 flex gap-3 rounded-xl bg-white p-4 shadow-[0_0_0_1px_rgba(240,230,210,1)]"
            animate={live ? { y: [0, 0, -10, -10, 0, 0], rotate: [0, 0, -1.2, -1.2, 0, 0], boxShadow: ["0 0 0 1px rgba(240,230,210,1)", "0 0 0 1px rgba(240,230,210,1)", "0 30px 50px -20px rgba(120,56,20,0.35)", "0 30px 50px -20px rgba(120,56,20,0.35)", "0 0 0 1px rgba(240,230,210,1)", "0 0 0 1px rgba(240,230,210,1)"] } : undefined}
            transition={{ duration: 6, repeat: Infinity, times: [0, 0.35, 0.45, 0.7, 0.8, 1], ease: "easeInOut" }}
          >
            <GripVertical className="mt-0.5 size-4 shrink-0 text-lx-coral" aria-hidden />
            <div className="flex-1">
              <SkeletonLines widths={[92, 100, 64]} />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["Evidence · p.8", "Case data · p.12"].map((c) => (
                  <span key={c} className="rounded-full bg-lx-butter px-2 py-0.5 font-mono text-[9.5px] text-[#B23A12]">{c}</span>
                ))}
              </div>
            </div>
          </motion.div>
          <div aria-hidden className="absolute inset-x-6 -bottom-2 h-1 rounded-full bg-lx-accent-bright/0" />
        </div>
      </div>
    </div>
  );
}

function ChartBars({ reduce }: { reduce: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const seen = useInView(ref, { once: true });
  return (
    <svg ref={ref} viewBox="0 0 220 90" className="mt-3 w-full" aria-hidden>
      {[28, 44, 38, 60, 72, 84].map((h, i) => (
        <motion.rect
          key={i}
          x={8 + i * 35}
          y={90 - h}
          width="22"
          height={h}
          rx="5"
          fill={i === 5 ? "#5B5BD6" : "#C9CBF5"}
          fillOpacity={i === 5 ? 1 : 0.45}
          style={{ transformBox: "fill-box", originY: 1 }}
          initial={reduce ? false : { scaleY: 0 }}
          animate={seen || reduce ? { scaleY: 1 } : undefined}
          transition={{ duration: 0.9, ease: EASE, delay: 0.2 + i * 0.06 }}
        />
      ))}
    </svg>
  );
}

function AiPanel({ live, reduce }: { live: boolean; reduce: boolean }) {
  const [shown, setShown] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    if (!live || shown) return;
    const t = setTimeout(() => setShown(true), 1200);
    return () => clearTimeout(t);
  }, [live, shown, reduce]);
  const visible = shown || reduce;
  const [preview, setPreview] = useState("CFO");

  return (
    <aside aria-label="AI assistant (illustration)" className="border-t border-lx-line/80 bg-white/70 p-5 md:border-t-0 md:border-l">
      <div className="flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-lg bg-lx-accent">
          <Sparkles className="size-3.5 text-white" aria-hidden />
        </span>
        <span className="text-[13px] font-semibold">Assistant</span>
        <MonoTag className="ml-auto">Grounded</MonoTag>
      </div>

      <div className="mt-5 flex items-center gap-2 rounded-xl bg-lx-canvas px-3 py-2.5 text-[12.5px] text-lx-ink shadow-[0_0_0_1px_rgba(240,230,210,1)]">
        <Wand2 className="size-3.5 shrink-0 text-lx-accent" aria-hidden />
        Simplify this for a CFO
      </div>

      <AnimatePresence>
        {visible && (
          <motion.div
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="mt-4 rounded-xl bg-white p-3.5 shadow-[0_0_0_1px_rgba(240,230,210,1),0_20px_40px_-24px_rgba(120,56,20,0.35)]"
          >
            <MonoTag>Suggestion</MonoTag>
            <p className="mt-2.5 rounded-md bg-[#FDE3DE] px-2 py-1.5 text-[12px] leading-snug text-[#8E1F18] line-through decoration-[#D7261E]/40">
              Total cost of ownership is optimised via a hybrid licensing construct.
            </p>
            <p className="mt-1.5 rounded-md bg-lx-butter px-2 py-1.5 text-[12px] leading-snug text-[#7A2E10]">
              You pay {SAMPLE_FACTS.licence.value.replace(" licence", "")}, plus a one-time ₹1,20,000 to set up.
            </p>
            <p className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] text-[#B23A12]">
              <Check className="size-3" strokeWidth={3} aria-hidden /> numbers preserved
            </p>
            <div className="mt-3 flex gap-2">
              <span className="rounded-lg bg-lx-accent px-2.5 py-1 text-[11px] font-medium text-white">Apply</span>
              <span className="rounded-lg px-2.5 py-1 text-[11px] text-lx-muted shadow-[0_0_0_1px_rgba(240,230,210,1)]">Discard</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6">
        <div className="flex items-center gap-2">
          <Eye className="size-3.5 text-lx-muted" aria-hidden />
          <MonoTag>Preview as</MonoTag>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {["CEO", "CFO", "CTO", "Ops"].map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={preview === r}
              onClick={() => setPreview(r)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:outline-none",
                preview === r ? "bg-lx-ink text-white" : "bg-lx-canvas text-lx-muted shadow-[0_0_0_1px_rgba(240,230,210,1)] hover:text-lx-ink",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
