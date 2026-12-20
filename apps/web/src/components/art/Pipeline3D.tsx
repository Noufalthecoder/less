import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * Isometric "content pipeline": a stack of source pages feeds a glowing processing cube, which pipes out to three
 * stakeholder towers. Gradient packets travel through the pipes (SVG animateMotion — no JS, composited by the
 * browser). Colours follow the brand gradient: aqua → mist → coral.
 */

const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;
const U = 22; // px per grid unit
const OX = 150;
const OY = 92;

/** Grid (x right-back, y left-back, z up) → screen. */
function iso(x: number, y: number, z: number): [number, number] {
  return [OX + (x - y) * COS * U, OY + (x + y) * SIN * U - z * U];
}
const pts = (p: [number, number][]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

/** Faces of a box at (x,y,z) with size (w,d,h): top, left (y-facing), right (x-facing). */
function box(x: number, y: number, z: number, w: number, d: number, h: number) {
  const t = z + h;
  return {
    top: pts([iso(x, y, t), iso(x + w, y, t), iso(x + w, y + d, t), iso(x, y + d, t)]),
    left: pts([iso(x, y + d, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x, y + d, z)]),
    right: pts([iso(x + w, y, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x + w, y, z)]),
  };
}

function Box({ b, top, left, right, stroke }: { b: ReturnType<typeof box>; top: string; left: string; right: string; stroke: string }) {
  return (
    <g strokeWidth={0.75} stroke={stroke} strokeLinejoin="round">
      <polygon points={b.left} fill={left} />
      <polygon points={b.right} fill={right} />
      <polygon points={b.top} fill={top} />
    </g>
  );
}

/** A pipe between two grid points at height z, drawn as an iso polyline (x leg then y leg). */
function pipe(a: [number, number], b: [number, number], z: number) {
  const p1 = iso(a[0], a[1], z);
  const mid = iso(b[0], a[1], z);
  const p2 = iso(b[0], b[1], z);
  return `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${mid[0].toFixed(1)} ${mid[1].toFixed(1)} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
}

const TOWERS = [
  { y: -2.6, h: 2.4, top: "#3cc6d9", label: "CEO" },
  { y: 0, h: 3.2, top: "#a9cfc9", label: "Product" },
  { y: 2.6, h: 1.9, top: "#ff8a6b", label: "Eng" },
];

export function Pipeline3D({ className, dark = true }: { className?: string; dark?: boolean }) {
  const id = useId().replace(/:/g, "");
  const stroke = dark ? "rgb(255 255 255 / 0.18)" : "rgb(13 27 46 / 0.12)";
  const face = dark ? { top: "#22385a", left: "#132640", right: "#1a3050" } : { top: "#ffffff", left: "#e7ecf3", right: "#d6dde8" };
  const pipeBody = dark ? "rgb(255 255 255 / 0.10)" : "rgb(13 27 46 / 0.08)";
  const pipes = [pipe([1.2, 0.5], [3.2, 0.5], 0.5), ...TOWERS.map((t) => pipe([5.4, 0.5], [9, t.y + 0.5], 0.5))];

  return (
    <svg viewBox="0 0 470 250" className={cn("h-auto w-full", className)} role="img" aria-label="Source document flowing through LESS. into three stakeholder views">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="470" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3cc6d9" />
          <stop offset="0.45" stopColor="#8fd0d3" />
          <stop offset="0.75" stopColor="#f2a98f" />
          <stop offset="1" stopColor="#ff8a6b" />
        </linearGradient>
        <radialGradient id={`${id}-core`}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#8fd0d3" stopOpacity="0.6" />
          <stop offset="1" stopColor="#3cc6d9" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* floor grid */}
      <g stroke={dark ? "rgb(255 255 255 / 0.05)" : "rgb(13 27 46 / 0.06)"} strokeWidth={0.75}>
        {Array.from({ length: 9 }, (_, i) => {
          const a = iso(-1 + i * 1.5, -3.5, 0);
          const b = iso(-1 + i * 1.5, 4.5, 0);
          return <line key={`a${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })}
        {Array.from({ length: 9 }, (_, i) => {
          const a = iso(-1, -3.5 + i, 0);
          const b = iso(11, -3.5 + i, 0);
          return <line key={`b${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })}
      </g>

      {/* pipes: soft body, flowing gradient core, travelling packets */}
      {pipes.map((d, i) => (
        <g key={i}>
          <path d={d} fill="none" stroke={pipeBody} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
          <path d={d} fill="none" stroke={`url(#${id}-g)`} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="lx-flow" />
          {[0, 1].map((k) => (
            <circle key={k} r={3.2} fill={`url(#${id}-g)`}>
              <animateMotion dur={`${2.4 + i * 0.3}s`} begin={`${k * 1.2 + i * 0.25}s`} repeatCount="indefinite" path={d} />
            </circle>
          ))}
        </g>
      ))}

      {/* source: stack of pages */}
      <g className="lx-hover" style={{ animationDelay: "-1s" }}>
        {[0, 1, 2, 3].map((k) => (
          <Box key={k} b={box(-0.2, -0.3, 0.25 + k * 0.42, 1.6, 1.6, 0.3)} top={k === 3 ? "#ffffff" : face.top} left={face.left} right={face.right} stroke={stroke} />
        ))}
        {[0, 1, 2].map((k) => {
          const a = iso(0.15, -0.05 + k * 0.4, 2.0);
          const b = iso(1.05, -0.05 + k * 0.4, 2.0);
          return <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#9fb4c8" strokeWidth={1.2} strokeLinecap="round" />;
        })}
      </g>

      {/* engine: glowing cube */}
      <g>
        <Box b={box(3.2, -0.5, 0, 2.2, 2, 2)} top={face.top} left={face.left} right={face.right} stroke={stroke} />
        <polygon points={box(3.45, -0.25, 2, 1.7, 1.5, 0).top} fill={`url(#${id}-g)`} className="lx-glow" />
        {(() => {
          const c = iso(4.3, 0.5, 2.7);
          return <circle cx={c[0]} cy={c[1]} r={24} fill={`url(#${id}-core)`} className="lx-glow" />;
        })()}
      </g>

      {/* stakeholder towers */}
      {TOWERS.map((t, i) => {
        const b = box(9, t.y, 0, 1.1, 1.1, t.h);
        const lab = iso(9.55, t.y + 0.55, t.h + 0.9);
        return (
          <g key={t.label} className="lx-hover" style={{ animationDelay: `${-i * 1.1}s` }}>
            <Box b={b} top={t.top} left={face.left} right={face.right} stroke={stroke} />
            <text x={lab[0]} y={lab[1]} textAnchor="middle" fontSize="9" fontFamily="var(--font-geist-mono), monospace" fill={dark ? "rgb(255 255 255 / 0.7)" : "#5d6475"}>
              {t.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
