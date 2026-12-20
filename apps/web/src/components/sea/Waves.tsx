"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Living sea surface. Each layer's crest line is a sum of three travelling sine waves (long swell + two
 * shorter chops moving in opposite directions), recomputed every frame, so the surface rises, rolls and
 * breaks up like real water instead of sliding a fixed shape sideways.
 *
 * Cheap by design: one shared requestAnimationFrame loop for the whole page, ~60 points per layer, and only
 * instances that are on screen are updated. Reduced motion: a still frame.
 */

const W = 1440;
const H = 120;
const STEP = 24;

export type WaveLayer = {
  fill: string;
  opacity?: number;
  /** How far up the band the water reaches (0–100%). */
  height: string;
  /** Larger = calmer. Seconds for the swell to travel roughly one screen width. */
  dur: number;
  reverse?: boolean;
  /** Varies the wave mix per layer. */
  shape?: number;
};

type Live = { visible: boolean; draw: (t: number) => void };
const live = new Set<Live>();
let raf = 0;
function loop(now: number) {
  const t = now / 1000;
  for (const l of live) if (l.visible) l.draw(t);
  raf = live.size ? requestAnimationFrame(loop) : 0;
}

function crest(layer: WaveLayer, i: number, t: number) {
  const s = layer.shape ?? i;
  const dir = layer.reverse ? -1 : 1;
  const speed = (Math.PI * 2) / layer.dur;
  const level = H * (1 - parseFloat(layer.height) / 100);
  const amp = 7 + (s % 3) * 2.5;
  const pts: [number, number][] = [];
  for (let x = 0; x <= W; x += STEP) {
    const u = x / W;
    const y =
      level +
      amp * Math.sin(u * Math.PI * (2 + (s % 2)) - dir * t * speed + s * 1.3) +
      amp * 0.45 * Math.sin(u * Math.PI * (5 + s) + dir * t * speed * 1.7 + s) +
      amp * 0.22 * Math.sin(u * Math.PI * 11 - t * speed * 2.6 + s * 2.1);
    pts.push([x, Math.max(1, y)]);
  }
  // Smooth curve through the points (quadratic segments via midpoints), then close down to the bottom.
  let d = `M0 ${H} L0 ${pts[0]![1].toFixed(1)}`;
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1]!;
    const [x1, y1] = pts[k]!;
    d += ` Q${x0} ${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)}`;
  }
  const last = pts[pts.length - 1]!;
  return `${d} L${W} ${last[1].toFixed(1)} L${W} ${H} Z`;
}

export function Waves({ layers, className, flip }: { layers: WaveLayer[]; className?: string; flip?: boolean }) {
  const box = React.useRef<HTMLDivElement>(null);
  const paths = React.useRef<(SVGPathElement | null)[]>([]);

  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const me: Live = {
      visible: false,
      draw: (t) => layers.forEach((l, i) => paths.current[i]?.setAttribute("d", crest(l, i, t))),
    };
    me.draw(0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => (me.visible = !!e?.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    live.add(me);
    if (!raf) raf = requestAnimationFrame(loop);
    return () => {
      io.disconnect();
      live.delete(me);
    };
  }, [layers]);

  return (
    <div ref={box} aria-hidden className={cn("sea-waves", className)} style={flip ? { transform: "scaleY(-1)" } : undefined}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {layers.map((l, i) => (
          <path key={i} ref={(p) => void (paths.current[i] = p)} d={crest(l, i, 0)} fill={l.fill} fillOpacity={l.opacity ?? 1} />
        ))}
      </svg>
    </div>
  );
}

/**
 * A moving shoreline between two sections: the upper section's colour on top, the next section's colour
 * rising from below, with translucent water layers in between.
 */
export function WaveDivider({ from, to, tint = "#3cc6d9", className }: { from: string; to: string; tint?: string; className?: string }) {
  const layers = React.useMemo<WaveLayer[]>(
    () => [
      { fill: tint, opacity: 0.18, dur: 16, height: "92%", shape: 1 },
      { fill: tint, opacity: 0.28, dur: 12, height: "72%", reverse: true, shape: 2 },
      { fill: to, dur: 14, height: "48%", shape: 0 },
    ],
    [to, tint],
  );
  return (
    <div aria-hidden className={cn("relative h-24 md:h-32", className)} style={{ background: from }}>
      <Waves className="inset-0" layers={layers} />
    </div>
  );
}
