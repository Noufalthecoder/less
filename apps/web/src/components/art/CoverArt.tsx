import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * Generative cover image for a card: deep navy, aqua→coral aurora light, a small isometric block composition and a
 * wave line. Deterministic per `seed`, so every brochure/document gets its own stable artwork without image files.
 */

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const COS = Math.cos(Math.PI / 6);

function cube(cx: number, cy: number, s: number) {
  const dx = s * COS;
  const top = `${cx},${cy - s} ${cx + dx},${cy - s / 2} ${cx},${cy} ${cx - dx},${cy - s / 2}`;
  const left = `${cx - dx},${cy - s / 2} ${cx},${cy} ${cx},${cy + s} ${cx - dx},${cy + s / 2}`;
  const right = `${cx + dx},${cy - s / 2} ${cx},${cy} ${cx},${cy + s} ${cx + dx},${cy + s / 2}`;
  return { top, left, right };
}

export function CoverArt({ seed, className, label }: { seed: string; className?: string; label?: string }) {
  const id = useId().replace(/:/g, "");
  const r = rng(seed);
  const a = { x: 20 + r() * 120, y: -20 + r() * 60 };
  const b = { x: 180 + r() * 120, y: 60 + r() * 60 };
  const hue = r() > 0.5;
  // An isometric cluster: 3–6 cubes on a small grid, one lit with the gradient.
  const n = 3 + Math.floor(r() * 4);
  const s = 13;
  const cx0 = 210 + r() * 40;
  const cy0 = 74 + r() * 10;
  const cells = Array.from({ length: n }, (_, i) => {
    const gx = Math.floor(r() * 3);
    const gy = Math.floor(r() * 3);
    const gz = i < 2 ? 0 : Math.floor(r() * 2);
    return { gx, gy, gz };
  }).sort((p, q) => p.gx + p.gy - (q.gx + q.gy) || p.gz - q.gz);
  const lit = Math.floor(r() * n);
  const wave = Array.from({ length: 9 }, (_, i) => `${i * 40},${118 + Math.sin(i * 1.3 + r() * 6) * 6}`).join(" ");

  return (
    <svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" className={cn("block h-full w-full", className)} aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3cc6d9" />
          <stop offset="0.5" stopColor="#bfc9bf" />
          <stop offset="1" stopColor="#ff8a6b" />
        </linearGradient>
        <radialGradient id={`${id}-a`}>
          <stop offset="0" stopColor={hue ? "#3cc6d9" : "#ff8a6b"} stopOpacity="0.75" />
          <stop offset="1" stopColor={hue ? "#3cc6d9" : "#ff8a6b"} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-b`}>
          <stop offset="0" stopColor={hue ? "#ff8a6b" : "#3cc6d9"} stopOpacity="0.6" />
          <stop offset="1" stopColor={hue ? "#ff8a6b" : "#3cc6d9"} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="140" fill="#0d1b2e" />
      <circle cx={a.x} cy={a.y} r="120" fill={`url(#${id}-a)`} />
      <circle cx={b.x} cy={b.y} r="110" fill={`url(#${id}-b)`} />
      {/* fine dot grid */}
      <g fill="rgb(255 255 255 / 0.07)">
        {Array.from({ length: 64 }, (_, i) => (
          <circle key={i} cx={10 + (i % 16) * 20} cy={10 + Math.floor(i / 16) * 20} r="0.9" />
        ))}
      </g>
      {cells.map((c, i) => {
        const x = cx0 + (c.gx - c.gy) * s * COS;
        const y = cy0 + (c.gx + c.gy) * s * 0.5 - c.gz * s;
        const f = cube(x, y, s);
        const on = i === lit;
        return (
          <g key={i} stroke="rgb(255 255 255 / 0.22)" strokeWidth="0.6" strokeLinejoin="round">
            <polygon points={f.left} fill={on ? "#0f9ab3" : "#1a2f4d"} />
            <polygon points={f.right} fill={on ? "#e06a4c" : "#223a5c"} />
            <polygon points={f.top} fill={on ? `url(#${id}-g)` : "#2c4a70"} />
          </g>
        );
      })}
      <polyline points={wave} fill="none" stroke={`url(#${id}-g)`} strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}
