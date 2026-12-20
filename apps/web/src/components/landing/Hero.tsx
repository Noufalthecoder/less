"use client";

import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import * as React from "react";

import { EASE, useReduceMotion } from "@/components/home/motion";
import { Ocean } from "@/components/sea/Ocean";
import { cn } from "@/lib/utils";

import { CubeFaces, type G, Iso } from "./cubes";
import { Eyebrow, RiseLines, WRAP } from "./parts";
import { EASE_MOVE, Thread } from "./scene";

/** The curtain preloader clears at ~1s; hero motion starts just after it. */
const PRE = 0.15; // small lead-in after first paint (no preloader)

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

/** Lit top, mid side, shadow side (sea palette). */
const TONES = ["#ffffff", "#d9f1f6", "#a9dde8"];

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
    // Clear zones around the blocks being assembled: [cx, cy, radius]. Particles never enter them.
    let zones: [number, number, number][] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const measure = () => {
      const b = cv.getBoundingClientRect();
      w = b.width;
      h = b.height;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const live = (anchors.current ?? []).filter((el): el is HTMLDivElement => !!el && el.offsetParent !== null);
      zones = live.map((el) => {
        const r = el.getBoundingClientRect();
        const k = r.width / 64; // the anchor is 64px wide, scaled with the conveyor
        // centred on the block (the anchor sits a little above it), wide enough for the biggest stakeholder shape
        return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2 + 32 * k, 150 * k] as [number, number, number];
      });
      // The stream lands on the left edge of each block's clear zone, so it reads as feeding the block, not passing through it.
      targets = zones.map(([x, y, R]) => [x - R * 0.95, y] as [number, number]);
    };
    measure();

    /** 0 inside a clear zone, 1 well outside it; used to push ambient cubes out and fade any cube that drifts close. */
    const clearance = (x: number, y: number, pad: number) => {
      let m = 1;
      for (const [cx, cy, R] of zones) {
        const d = Math.hypot(x - cx, y - cy) - R - pad;
        m = Math.min(m, Math.max(0, Math.min(1, d / 40)));
      }
      return m;
    };

    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const cloud = () => [w * (0.13 + gauss() * 0.2), h * (0.5 + gauss() * 0.5)] as const;
    // Cube radius scales gently with the viewport so the cloud keeps the same feel from laptop to wide screens.
    const unit = () => Math.max(0.8, Math.min(1.25, w / 1440));
    const make = (travel: boolean): P => {
      let [x, y] = cloud();
      for (let n = 0; n < 8 && clearance(x, y, 20) < 1; n++) [x, y] = cloud(); // never spawn on a block
      const tg = targets[Math.floor(Math.random() * Math.max(1, targets.length))] ?? [w * 0.6, h * 0.5];
      return {
        x,
        y,
        r: (11 + Math.random() * (travel ? 4 : 6)) * unit(),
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
    const N = w < 700 ? 40 : 150;
    const ps: P[] = Array.from({ length: N }, (_, i) => make(i % 3 === 0));

    const cube = (p: P, alpha: number) => {
      const r = p.r;
      const sy = 0.78 + 0.22 * Math.abs(Math.cos(p.tilt)); // less squash: cubes stay chunky as they tumble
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
        ctx.strokeStyle = "rgba(25,27,24,0.1)";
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
          // drifted into a block's clear zone: ease back out, away from its centre
          for (const [cx, cy, R] of zones) {
            const dx = p.x - cx;
            const dy = p.y - cy;
            const d = Math.hypot(dx, dy) || 1;
            const over = R + p.r + 20 - d;
            if (over > 0) {
              p.x += (dx / d) * Math.min(over, 1.5);
              p.y += (dy / d) * Math.min(over, 1.5);
            }
          }
        }
        alpha *= clearance(p.x, p.y, p.r);
        if (alpha <= 0.01) {
          p.a += p.va;
          p.tilt += 0.012;
          continue;
        }
        p.a += p.va;
        p.tilt += 0.012;
        cube(p, alpha);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#0f9ab3";
      ctx.lineWidth = 1;
      for (let i = 0; i + 1 < ps.length; i += 5) {
        const a = ps[i]!;
        const b = ps[i + 1]!;
        if (a.travel || b.travel || Math.hypot(a.x - b.x, a.y - b.y) > 95) continue;
        if (clearance(a.x, a.y, a.r) < 1 || clearance(b.x, b.y, b.r) < 1) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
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

/* ---------------------------------------------------------------- conveyor */

/** Centre a list of cells on the origin. */
const centre = (cells: G[]): G[] => {
  const m = [0, 1, 2].map((a) => cells.reduce((t, c) => t + c[a]!, 0) / cells.length);
  return cells.map((c) => [c[0] - m[0]!, c[1] - m[1]!, c[2] - m[2]!] as const);
};
const cells = (f: (x: number, y: number, z: number) => boolean, n = 3): G[] => {
  const out: G[] = [];
  for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) if (f(x, y, z)) out.push([x, y, z]);
  return centre(out);
};

/** A finished brochure: one 3×3 slab of small cubes per page, stacked into a dense block (top page first). */
const brochureCells = (pages: number): G[] => {
  const out: G[] = [];
  for (let p = pages - 1; p >= 0; p--) for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) out.push([x, p * 1.3, z]);
  return centre(out);
};

/**
 * One block per stakeholder: a rising bar (business case), a framed view (product fit) and a stacked system (engineering).
 * Page counts match the generated brochures in "How it works".
 */
const STAKES = [
  { label: "CEO", need: "Business case", pages: 6, accent: 8, cells: cells((x, y, z) => z < 2 && y <= x) },
  { label: "Product", need: "Customer and roadmap fit", pages: 7, accent: 4, cells: cells((x, y, z) => (z === 0 && !(x === 1 && y === 1)) || (z === 1 && y === 0)) },
  { label: "Engineering", need: "Architecture, integrations, risk", pages: 8, accent: 10, cells: cells((x, y, z) => z < 2 && (y === 0 || (y === 1 && x > 0) || (y === 2 && x === 2 && z === 0))) },
].map((s) => ({ ...s, brochure: brochureCells(s.pages) }));

const CS = 38; // cube size
const BS = 0.56; // brochure cubes are smaller, so the finished brochure reads as dense panels
const SLOT_X = [-390, 0, 520, 700]; // assembling → named in the centre → finished brochure at the right end → gone
const STEP_MS = 2800;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const rnd = (a: number, b: number) => {
  const v = Math.sin(a * 91.17 + b * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

function BlockCube({
  shape,
  page,
  done,
  k,
  i,
  assemble,
  accent,
}: {
  shape: G | undefined;
  page: G | undefined;
  done: boolean;
  k: number;
  i: number;
  assemble: boolean;
  accent: boolean;
}) {
  const at = (g: G, f: number) => ({ x: Math.round(g[0] * CS * f), y: Math.round(-g[1] * CS * f), z: Math.round(g[2] * CS * f) });
  // In the block: the stakeholder shape (extra cubes hidden). At the right end: one panel per brochure page.
  const target = done
    ? page
      ? { ...at(page, BS), scale: BS, opacity: 1 }
      : { ...at(shape ?? [0, 0, 0], BS), scale: 0, opacity: 0 }
    : shape
      ? { ...at(shape, 1), scale: 1, opacity: 1 }
      : { ...at(page ?? [0, 0, 0], 1), scale: 0, opacity: 0 };
  // Cubes of a new block fly in from the particle stream on the left and click into place.
  const from =
    assemble && shape
      ? { x: Math.round(shape[0] * CS - 170 - rnd(k, i) * 150), y: Math.round(-shape[1] * CS + rnd(i, k) * 170 - 85), z: Math.round(shape[2] * CS + rnd(k + i, 3) * 120 - 60), scale: 1, opacity: 0 }
      : false;
  return (
    <motion.div
      className="lp-cube"
      initial={from}
      animate={target}
      transition={{ duration: done ? 1.05 : 0.9, ease: EASE_MOVE, delay: done ? 0.1 + i * 0.01 : 0.05 + i * 0.045 }}
    >
      <CubeFaces s={CS} accent={accent} />
    </motion.div>
  );
}

function Block({ k, pos, assemble }: { k: number; pos: number; assemble: boolean }) {
  const st = STAKES[mod(k, 3)]!;
  const n = Math.max(st.cells.length, st.brochure.length);
  return (
    <motion.div
      className="absolute top-0 left-0"
      initial={assemble ? { x: SLOT_X[0], opacity: 1 } : false}
      animate={{ x: SLOT_X[Math.min(pos, 3)], opacity: pos >= 3 ? 0 : 1 }}
      transition={{ duration: 1.05, ease: EASE_MOVE }}
    >
      <Iso className="top-0 left-0">
        {Array.from({ length: n }, (_, i) => (
          <BlockCube
            key={i}
            shape={st.cells[i]}
            page={st.brochure[i]}
            done={pos >= 2}
            k={k}
            i={i}
            assemble={assemble}
            accent={(pos === 1 && i === st.accent) || (pos === 2 && i < 9)}
          />
        ))}
      </Iso>
    </motion.div>
  );
}

const CORNERS = ["top-0 left-0 border-t border-l", "top-0 right-0 border-t border-r", "bottom-0 left-0 border-b border-l", "right-0 bottom-0 border-r border-b"];

function Bracket({ x, w, h, tag, children }: { x: number; w: number; h: number; tag: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="absolute" style={{ left: x - w / 2, top: -h / 2, width: w, height: h }}>
      {CORNERS.map((c) => (
        <span key={c} className={cn("absolute size-3 border-lp-accent", c)} />
      ))}
      {children}
      <div className="absolute -top-10 left-1/2 -translate-x-1/2">
        <AnimatePresence mode="wait" initial={false}>
          {tag}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Tag({ id, strong, rest }: { id: string; strong: string; rest: string[] }) {
  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.25 }}
      className="flex items-center gap-3 border border-lp-line bg-lp-canvas/90 px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] whitespace-nowrap uppercase"
    >
      <span className="size-1.5 bg-lp-accent" />
      <span className="font-medium text-lp-ink">{strong}</span>
      {rest.map((r) => (
        <span key={r} className="text-lp-muted">
          {r}
        </span>
      ))}
    </motion.div>
  );
}

/**
 * Blocks build up from the particle stream, are named in the centre bracket, then travel to the right end where they
 * re-form as the finished brochure: one panel per page.
 */
function Conveyor({ anchor }: { anchor: (el: HTMLDivElement | null) => void }) {
  const reduce = useReduceMotion();
  const [tick, setTick] = React.useState(1);
  React.useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setTick((t) => t + 1), STEP_MS);
    return () => clearInterval(id);
  }, [reduce]);
  const cur = STAKES[mod(tick, 3)]!;
  const out = STAKES[mod(tick - 1, 3)]!;
  const keys = [tick + 1, tick, tick - 1, tick - 2];

  return (
    <div
      role="img"
      aria-label="One source document becomes three stakeholder experiences, CEO, Product and Engineering, each published as its own brochure."
      className="pointer-events-none absolute top-[56%] left-[46%] hidden origin-center lg:block [@media(max-height:1000px)]:scale-[0.86] [@media(max-height:820px)]:scale-[0.7]"
    >
      {/* where the particle stream flows to */}
      <div ref={anchor} className="absolute -top-8 size-16" style={{ left: SLOT_X[0]! - 32 }} />

      <Bracket x={0} w={330} h={280} tag={<Tag id={cur.label} strong={cur.label} rest={[cur.need, `${mod(tick, 3) + 1} / 3`]} />}>
        <span className="absolute right-5 bottom-5 size-1.5">
          <span className="lp-pulse absolute inset-0 rounded-full bg-lp-accent" />
          <span className="absolute inset-0 rounded-full bg-lp-accent" />
        </span>
      </Bracket>

      {/* the hand-off between the two brackets */}
      <span className="absolute -top-[3px] size-1.5" style={{ left: (165 + SLOT_X[2]! - 160) / 2 }}>
        <span className="lp-pulse absolute inset-0 rounded-full bg-lp-accent" />
        <span className="absolute inset-0 rounded-full bg-lp-accent" />
      </span>

      <Bracket
        x={SLOT_X[2]!}
        w={300}
        h={300}
        tag={<Tag id={`out-${out.label}`} strong={`${out.label} brochure`} rest={[`${out.pages} pages`, "Ready"]} />}
      />

      {keys.map((k) => (
        <Block key={k} k={k} pos={tick - k + 1} assemble={k > 2} /* blocks on screen at load start assembled */ />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- hero */

export function Hero() {
  const reduce = useReduceMotion();
  const anchors = React.useRef<(HTMLDivElement | null)[]>([]);
  const ref = React.useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  // The thread drops out of the headline's full stop as the hero scrolls away.
  const drop = useTransform(scrollYProgress, [0.02, 0.55], [0, 1], { clamp: true });

  const fade = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0 } : { duration: 0.8, ease: EASE, delay: delay + PRE },
  });

  return (
    <section ref={ref} id="top" className="relative flex flex-col overflow-hidden bg-lp-canvas pt-24 pb-[26svh] md:pt-28 lg:h-svh lg:pb-6 lg:min-h-[600px] [@media(max-height:820px)]:lg:pt-20">
      <Ocean className="h-[30svh]" />
      <Field anchors={anchors} />

      <div className={cn(WRAP, "relative flex flex-1 flex-col")}>
        <div className="grid flex-1 gap-8 lg:grid-cols-12">
          {/* One screen tall: the block row takes whatever height is left between the two halves of the headline. */}
          <div className="flex flex-col lg:col-span-10 lg:col-start-2">
            <Eyebrow>Content, reimagined</Eyebrow>
            <h1 className="sr-only">Less content. More decisions.</h1>
            <div aria-hidden className="mt-5 flex flex-1 flex-col text-[clamp(2.6rem,min(7vw,8.4vh),6.75rem)] leading-[0.9] font-medium tracking-[-0.06em] text-lp-ink">
              <span className="relative z-10">
                <RiseLines immediate delay={0.1 + PRE} lines={[{ text: "Less" }, { text: "content.", className: "pl-[0.9em]" }]} />
              </span>
              <span className="relative my-4 min-h-[2rem] flex-1 lg:my-0 lg:min-h-[12rem]">
                <motion.span className="absolute inset-0 block" {...fade(0.5)}>
                  <Conveyor
                    anchor={(el) => {
                      anchors.current[0] = el;
                    }}
                  />
                </motion.span>
              </span>
              <motion.span className="relative z-10 block pl-[1.4em] whitespace-nowrap md:pl-[2.6em]" {...fade(0.35)}>
                <Scramble text="More" start={PRE + 1.1} />
              </motion.span>
              <motion.span className="relative z-10 block pl-[2em] whitespace-nowrap md:pl-[3.4em]" {...fade(0.45)}>
                <Scramble text="decisions" start={PRE + 1.1} />
                <span className="relative inline-block text-lp-accent">
                  .
                  <Thread grow={drop} className="top-[0.82em] left-[0.12em] h-[40vh]" />
                </span>
              </motion.span>
            </div>
          </div>

        </div>

        <motion.div className="flex items-end justify-between gap-6 pt-6 font-mono text-[11px] tracking-[0.18em] text-lp-muted uppercase lg:mt-[12svh] lg:text-white lg:[text-shadow:0_1px_2px_rgb(10_37_64/0.7),0_0_14px_rgb(10_37_64/0.75)]" {...fade(0.9)}>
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
