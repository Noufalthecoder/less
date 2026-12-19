"use client";

import { motion, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { Cluster, type G, Iso } from "./cubes";
import { Eyebrow, FOCUS, RiseLines, WRAP, useGoTo } from "./parts";
import { Thread } from "./scene";

/** The curtain preloader clears at ~1s; hero motion starts just after it. */
const PRE = 0.9;

/* ---------------------------------------------------------------- letter scramble */

/** Letters jump to random offsets and snap back: on entry, on a loop, and when scrolling starts. */
function Scramble({ text, className, every = 4200, start = 0 }: { text: string; className?: string; every?: number; start?: number }) {
  const reduce = useReduceMotion();
  const chars = React.useMemo(() => Array.from(text), [text]);
  const [off, setOff] = React.useState<string[] | null>(null);

  React.useEffect(() => {
    if (reduce) return;
    const jumble = () =>
      setOff(chars.map(() => `translate(${(Math.random() - 0.5) * 0.5}em, ${(Math.random() - 0.5) * 0.7}em) rotate(${(Math.random() - 0.5) * 50}deg)`));
    const timers: number[] = [];
    const burst = () => {
      jumble();
      timers.push(window.setTimeout(() => setOff(null), 420));
    };
    timers.push(window.setTimeout(burst, start * 1000));
    const loop = window.setInterval(burst, every);
    let last = 0;
    const onScroll = () => {
      const now = performance.now();
      if (now - last > 1400 && window.scrollY < window.innerHeight) {
        last = now;
        burst();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(loop);
      window.removeEventListener("scroll", onScroll);
    };
  }, [chars, every, reduce, start]);

  return (
    <span className={cn("lp-scr", className)} aria-label={text} role="text">
      {chars.map((c, i) => (
        <span key={i} aria-hidden style={off ? { transform: off[i] } : undefined}>
          {c === " " ? "\u00a0" : c}
        </span>
      ))}
    </span>
  );
}

/* ---------------------------------------------------------------- particle field */

const TONES = ["#fdfcf8", "#e6e4db", "#cdcac0"];

interface P {
  x: number;
  y: number;
  r: number;
  a: number;
  va: number;
  tilt: number;
  t: number;
  speed: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  travel: boolean;
}

/** A canvas of small tumbling cubes: a dense cloud on the left, with a stream flowing into the block clusters. */
function Field({ anchors }: { anchors: React.RefObject<(HTMLDivElement | null)[]> }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const reduce = useReduceMotion();

  React.useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let w = 0;
    let h = 0;
    let targets: [number, number][] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const measure = () => {
      const b = cv.getBoundingClientRect();
      w = b.width;
      h = b.height;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      targets = (anchors.current ?? [])
        .filter((el): el is HTMLDivElement => !!el && el.offsetParent !== null)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return [r.left - b.left + r.width / 2, r.top - b.top + r.height * 0.55] as [number, number];
        });
    };
    measure();

    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const cloud = () => [w * (0.08 + gauss() * 0.12), h * (0.55 + gauss() * 0.32)] as const;
    const make = (travel: boolean): P => {
      const [x, y] = cloud();
      const tg = targets[Math.floor(Math.random() * Math.max(1, targets.length))] ?? [w * 0.6, h * 0.5];
      return {
        x,
        y,
        r: 2.5 + Math.random() * (travel ? 4 : 5),
        a: Math.random() * Math.PI,
        va: (Math.random() - 0.5) * 0.03,
        tilt: Math.random() * Math.PI * 2,
        t: Math.random(),
        speed: 0.0016 + Math.random() * 0.0022,
        sx: x,
        sy: y,
        tx: tg[0] + gauss() * 30,
        ty: tg[1] + gauss() * 24,
        travel,
      };
    };
    const N = w < 700 ? 60 : 170;
    const ps: P[] = Array.from({ length: N }, (_, i) => make(i % 3 === 0));

    const cube = (p: P, alpha: number) => {
      const r = p.r;
      const sy = 0.55 + 0.45 * Math.abs(Math.cos(p.tilt));
      const v = (k: number) => [p.x + Math.cos(p.a + (k * Math.PI) / 3) * r, p.y + Math.sin(p.a + (k * Math.PI) / 3) * r * sy] as const;
      ctx.globalAlpha = alpha;
      for (let f = 0; f < 3; f++) {
        const a1 = v(f * 2);
        const a2 = v(f * 2 + 1);
        const a3 = v(f * 2 + 2);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(a1[0], a1[1]);
        ctx.lineTo(a2[0], a2[1]);
        ctx.lineTo(a3[0], a3[1]);
        ctx.closePath();
        ctx.fillStyle = TONES[f] ?? "#fff";
        ctx.fill();
        ctx.strokeStyle = "rgba(25,27,24,0.14)";
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    };

    let id = 0;
    let visible = true;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        let alpha = 1;
        if (p.travel) {
          p.t += p.speed;
          if (p.t >= 1) Object.assign(p, make(true), { t: 0 });
          const e = ease(p.t);
          p.x = p.sx + (p.tx - p.sx) * e;
          p.y = p.sy + (p.ty - p.sy) * e + Math.sin(e * Math.PI) * 40;
          alpha = p.t > 0.85 ? (1 - p.t) / 0.15 : Math.min(1, p.t * 6);
        } else {
          p.x += Math.sin(p.tilt) * 0.12;
          p.y += Math.cos(p.tilt * 1.3) * 0.1;
        }
        p.a += p.va;
        p.tilt += 0.012;
        cube(p, alpha);
      }
      ctx.globalAlpha = 1;
      if (visible && !reduce) id = requestAnimationFrame(frame);
    };
    frame();

    const ro = new ResizeObserver(() => {
      measure();
      if (reduce) frame();
    });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      cancelAnimationFrame(id);
      if (visible && !reduce) id = requestAnimationFrame(frame);
    });
    io.observe(cv);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
      io.disconnect();
    };
  }, [anchors, reduce]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

/* ---------------------------------------------------------------- clusters */

const C_CEO: G[] = [
  [-1, 0, 0], [0, 0, 0], [1, 0, 0], [-1, 0, 1], [0, 0, 1], [1, 0, 1], [-1, 1, 0], [-1, 1, 1], [-1, 2, 0],
];
const C_PRODUCT: G[] = [
  [-1, 0, -1], [0, 0, -1], [1, 0, -1], [-1, 1, -1], [1, 1, -1], [-1, 2, -1], [0, 2, -1], [1, 2, -1],
  [-1, 0, 0], [1, 0, 0], [-1, 1, 0], [1, 1, 0], [0, 0, 0],
];
const C_ENG: G[] = [
  [-1, 0, 0], [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 2, 0], [1, 0, 1], [0, 0, 1], [1, 1, 1],
];
const CLUSTERS = [
  { label: "CEO", need: "Business case", cells: C_CEO },
  { label: "Product", need: "Customer and roadmap fit", cells: C_PRODUCT },
  { label: "Engineering", need: "Architecture, integrations, risk", cells: C_ENG },
];

/* ---------------------------------------------------------------- hero */

export function Hero() {
  const go = useGoTo();
  const reduce = useReduceMotion();
  const anchors = React.useRef<(HTMLDivElement | null)[]>([]);
  const ref = React.useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  // The thread drops out of the headline's full stop as the hero scrolls away.
  const drop = useTransform(scrollYProgress, [0.02, 0.55], [0, 1], { clamp: true });
  const lift = useTransform(scrollYProgress, [0, 1], [0, -90]);

  const fade = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0 } : { duration: 0.8, ease: EASE, delay: delay + PRE },
  });

  return (
    <section ref={ref} id="top" className="relative flex min-h-svh flex-col overflow-hidden bg-lp-canvas pt-24 pb-8 md:pt-28">
      <Field anchors={anchors} />

      <div className={cn(WRAP, "relative flex flex-1 flex-col")}>
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 lg:col-start-2">
            <Eyebrow>Content, reimagined</Eyebrow>
            <h1 className="mt-6 text-[clamp(3rem,7vw,6.75rem)] leading-[0.9] font-medium tracking-[-0.06em] text-lp-ink">
              <RiseLines immediate delay={0.1 + PRE} lines={[{ text: "Less" }, { text: "content.", className: "pl-[0.9em]" }]} />
              <span className="sr-only"> </span>
              <motion.span className="mt-2 block lg:mt-[clamp(10rem,31vh,17rem)] pl-[1.4em] whitespace-nowrap md:pl-[2.6em]" {...fade(0.35)}>
                <Scramble text="More" start={PRE + 1.1} />
              </motion.span>
              <motion.span className="block pl-[2em] whitespace-nowrap md:pl-[3.4em]" {...fade(0.45)}>
                <Scramble text="decisions" start={PRE + 1.1} />
                <span className="relative inline-block text-lp-accent">
                  .
                  <Thread grow={drop} className="top-[0.82em] left-[0.12em] h-[40vh]" />
                </span>
              </motion.span>
            </h1>
          </div>

          <motion.aside className="self-start border-l border-lp-accent bg-lp-canvas/70 pl-5 lg:col-span-3 lg:mt-12" {...fade(0.6)} style={{ y: lift }}>
            <p className="text-[0.98rem] leading-6 font-medium text-lp-ink">
              Turn one business document into clear, evidence-backed experiences for every person involved in the decision.
            </p>
            <p className="mt-3 text-[0.82rem] leading-6 text-lp-muted">
              A CEO needs the business case. A product manager needs customer and roadmap fit. A technical lead needs architecture, integrations and
              risk — without digging through the same 40-page document.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a
                href="#access"
                onClick={(e) => go(e, "#access")}
                className={cn("rounded-full bg-lp-ink px-5 py-2.5 text-sm font-medium text-lp-canvas transition-colors hover:bg-lp-accent-ink", FOCUS)}
              >
                Request access
              </a>
              <a
                href="#demo"
                onClick={(e) => go(e, "#demo")}
                className={cn("rounded-full border border-lp-line bg-lp-canvas/80 px-5 py-2.5 text-sm text-lp-ink transition-colors hover:bg-lp-surface", FOCUS)}
              >
                Explore the experience
              </a>
            </div>
          </motion.aside>
        </div>

        {/* The stream of cubes from the source settles into one block per stakeholder. */}
        <div
          role="img"
          aria-label="One source document branches into three stakeholder experiences: CEO, Product and Engineering."
          className="pointer-events-none absolute top-[clamp(13.5rem,39vh,21rem)] left-[31%] hidden gap-[2.6vw] lg:flex"
        >
          {CLUSTERS.map((c, i) => (
            <motion.div key={c.label} className="flex flex-col items-center" {...fade(0.5 + i * 0.15)}>
              <div
                ref={(el) => {
                  anchors.current[i] = el;
                }}
                className="relative h-28 w-36"
              >
                <Iso className="top-[64%] left-1/2">
                  <Cluster cells={c.cells} s={19} accent={i === 1 ? [12] : []} />
                </Iso>
                {i === 1 && (
                  <>
                    {["-top-3 -left-3 border-t border-l", "-top-3 -right-3 border-t border-r", "-bottom-1 -left-3 border-b border-l", "-right-3 -bottom-1 border-r border-b"].map(
                      (k) => (
                        <span key={k} className={cn("absolute size-2.5 border-lp-accent", k)} />
                      ),
                    )}
                    <span className="absolute -top-9 left-1/2 flex -translate-x-1/2 items-center gap-2 font-mono text-[10px] tracking-[0.14em] whitespace-nowrap text-lp-ink uppercase">
                      <span className="size-1.5 rounded-full bg-lp-accent" />
                      One source <span className="text-lp-muted">· three journeys</span>
                    </span>
                  </>
                )}
              </div>
              <p className="mt-3 font-mono text-[10px] tracking-[0.16em] text-lp-ink uppercase">{c.label}</p>
              <p className="mt-0.5 text-[11px] text-lp-muted">{c.need}</p>
            </motion.div>
          ))}
        </div>

        <motion.div className="mt-auto flex items-end justify-between gap-6 pt-10 font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase" {...fade(0.9)}>
          <Scramble text="IN / One source document" every={5200} start={PRE + 1.6} />
          <span className="hidden max-w-xs text-center normal-case tracking-normal xl:block">
            One source of truth. Multiple decision journeys. Every claim traceable.
          </span>
          <Scramble text="OUT / Three decision journeys" every={5200} start={PRE + 1.6} />
        </motion.div>
      </div>
    </section>
  );
}
