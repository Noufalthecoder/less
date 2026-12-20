"use client";

import { motion, type MotionValue, useTransform } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * CSS 3D isometric blocks (no WebGL). An <Iso> is a zero-size 3D origin seen from the isometric angle; cubes inside it
 * are positioned in grid units: gx to the right, gy up, gz towards the viewer.
 */
export type G = readonly [number, number, number];

const FACES = [
  { t: (h: number) => `translateZ(${h}px)`, k: "a" },
  { t: (h: number) => `rotateY(180deg) translateZ(${h}px)`, k: "a" },
  { t: (h: number) => `rotateY(90deg) translateZ(${h}px)`, k: "b" },
  { t: (h: number) => `rotateY(-90deg) translateZ(${h}px)`, k: "b" },
  { t: (h: number) => `rotateX(90deg) translateZ(${h}px)`, k: "top" },
  { t: (h: number) => `rotateX(-90deg) translateZ(${h}px)`, k: "top" },
] as const;

export function CubeFaces({ s, accent }: { s: number; accent?: boolean }) {
  const h = s / 2;
  return (
    <>
      {FACES.map((f, i) => (
        <span
          key={i}
          className={cn("lp-face", `lp-face-${f.k}`, accent && "lp-face-accent")}
          style={{ width: s, height: s, left: -h, top: -h, transform: f.t(h) }}
        />
      ))}
    </>
  );
}

export function Iso({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute", className)} style={style}>
      <div className="lp-iso">{children}</div>
    </div>
  );
}

/** A static block made of unit cubes. */
export function Cluster({ cells, s, accent = [] }: { cells: readonly G[]; s: number; accent?: number[] }) {
  return (
    <>
      {cells.map(([x, y, z], i) => (
        <div key={i} className="lp-cube" style={{ transform: `translate3d(${x * s}px, ${-y * s}px, ${z * s}px)` }}>
          <CubeFaces s={s} accent={accent.includes(i)} />
        </div>
      ))}
    </>
  );
}

/** All cells of an n×n×n block, centred on the origin. */
export function block(n: number): G[] {
  const o = (n - 1) / 2;
  const out: G[] = [];
  for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) out.push([x - o, y - o, z - o]);
  return out;
}

/** One cube that moves between grid positions as `p` passes through `stops` (one position per stop; null hides it). */
export function MorphCube({
  p,
  stops,
  path,
  s,
  accent,
}: {
  p: MotionValue<number>;
  stops: number[];
  path: readonly (G | null)[];
  s: number;
  accent?: boolean;
}) {
  const fill = (i: number): G => {
    for (let j = i; j < path.length; j++) if (path[j]) return path[j]!;
    for (let j = i; j >= 0; j--) if (path[j]) return path[j]!;
    return [0, 0, 0];
  };
  const pts = path.map((_, i) => fill(i));
  const x = useTransform(p, stops, pts.map((g) => g[0] * s));
  const y = useTransform(p, stops, pts.map((g) => -g[1] * s));
  const z = useTransform(p, stops, pts.map((g) => g[2] * s));
  const scale = useTransform(p, stops, path.map((g) => (g ? 1 : 0)));
  return (
    <motion.div className="lp-cube" style={{ x, y, z, scale }}>
      <CubeFaces s={s} accent={accent} />
    </motion.div>
  );
}
