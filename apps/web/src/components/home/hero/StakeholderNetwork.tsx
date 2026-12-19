"use client";

import {
  AnimatePresence,
  motion,
  type MotionValue,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { type CSSProperties, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { EASE, Glow } from "../motion";
import { type Role, roleById, TINT } from "../roles";
import { FloatingDocument } from "./FloatingDocument";
import { curve, DESKTOP, MOBILE, type NodePlacement, type NodeSize, type StageLayout } from "./networkLayout";

/** Stage-level CSS vars so each element can sit at its mobile or desktop coordinates without JS. */
function placeVars(desktop: { x: number; y: number }, mobile?: { x: number; y: number }): CSSProperties {
  return {
    "--x": `${(desktop.x / DESKTOP.w) * 100}%`,
    "--y": `${(desktop.y / DESKTOP.h) * 100}%`,
    "--mx": mobile ? `${(mobile.x / MOBILE.w) * 100}%` : "50%",
    "--my": mobile ? `${(mobile.y / MOBILE.h) * 100}%` : "50%",
  } as CSSProperties;
}

const SIZE: Record<NodeSize, string> = {
  lg: "text-[1.12em]",
  md: "text-[1em]",
  sm: "text-[0.88em]",
};

/**
 * Signature visual: one source document radiating to ten stakeholders.
 * Hover / focus / tap a stakeholder to see what they read first.
 */
export function StakeholderNetwork({ className }: { className?: string }) {
  const reduce = useReducedMotion() ?? false;
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef, { margin: "120px" });
  const [active, setActive] = useState<string | null>(null);
  const uid = useId().replace(/:/g, "");

  // Mouse parallax (desktop pointers only).
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const px = useSpring(mx, { stiffness: 60, damping: 20, mass: 0.6 });
  const py = useSpring(my, { stiffness: 60, damping: 20, mass: 0.6 });
  const glowX = useTransform(px, (v) => v * -14);
  const glowY = useTransform(py, (v) => v * -10);
  const docX = useTransform(px, (v) => v * 5);
  const docY = useTransform(py, (v) => v * 4);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reduce || e.pointerType !== "mouse") return;
      const r = e.currentTarget.getBoundingClientRect();
      mx.set(((e.clientX - r.left) / r.width - 0.5) * 2);
      my.set(((e.clientY - r.top) / r.height - 0.5) * 2);
    },
    [mx, my, reduce],
  );
  const onPointerLeave = useCallback(() => {
    mx.set(0);
    my.set(0);
  }, [mx, my]);

  // Pause SMIL particles while offscreen.
  useEffect(() => {
    const svgs = stageRef.current?.querySelectorAll<SVGSVGElement>("svg[data-net]");
    svgs?.forEach((s) => {
      if (typeof s.pauseAnimations !== "function") return;
      if (inView) s.unpauseAnimations();
      else s.pauseAnimations();
    });
  }, [inView]);

  // Tap outside / Escape clears the selection (mobile tap-to-reveal).
  useEffect(() => {
    if (!active) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.("[data-node]")) setActive(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [active]);

  const activeRole = active ? roleById(active) : null;
  const mobileById = useMemo(() => new Map(MOBILE.nodes.map((n) => [n.id, n])), []);

  return (
    <div className={cn("relative [container-type:inline-size]", className)}>
      <div
        ref={stageRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className="relative aspect-[1000/1320] w-full text-[3cqw] sm:aspect-[1000/600] sm:text-[clamp(10.5px,1.12cqw,15.5px)]"
        role="group"
        aria-label="Stakeholder intelligence network: one Enterprise SaaS Proposal, read by ten stakeholders"
      >
        {/* ambient */}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ x: glowX, y: glowY }}>
          <Glow className="top-[18%] left-[30%] h-[60%] w-[42%]" color="rgba(185,162,255,0.5)" />
          <Glow className="top-[4%] left-[58%] h-[45%] w-[30%]" color="rgba(245,182,230,0.38)" />
          <Glow className="top-[52%] left-[10%] h-[40%] w-[30%]" color="rgba(220,238,255,0.9)" />
          <Glow className="top-[55%] left-[62%] h-[40%] w-[28%]" color="rgba(216,248,232,0.8)" />
        </motion.div>

        <Links layout={DESKTOP} uid={`${uid}d`} active={active} reduce={reduce} className="hidden sm:block" />
        <Links layout={MOBILE} uid={`${uid}m`} active={active} reduce={reduce} className="sm:hidden" />

        {/* the source */}
        <motion.div
          className="absolute top-[var(--my)] left-[var(--mx)] z-10 -translate-x-1/2 -translate-y-1/2 sm:top-[var(--y)] sm:left-[var(--x)]"
          style={{ ...placeVars(DESKTOP.doc, MOBILE.doc), x: docX, y: docY }}
        >
          <div className="text-[0.8em] sm:text-[1em]">
            <FloatingDocument active={!!active} play={inView} />
          </div>
        </motion.div>

        {DESKTOP.nodes.map((p, i) => (
          <StakeholderNode
            key={p.id}
            role={roleById(p.id)}
            place={p}
            mobile={mobileById.get(p.id)}
            index={i}
            active={active}
            setActive={setActive}
            px={px}
            py={py}
            play={inView && !reduce}
            reduce={reduce}
            uid={uid}
          />
        ))}
      </div>

      {/* mobile: one shared caption instead of floating panels */}
      <div className="flex min-h-[11.5em] justify-center pt-[1.2em] text-[3cqw] sm:hidden" aria-hidden>
        <AnimatePresence mode="wait" initial={false}>
          {activeRole ? (
            <motion.div
              key={activeRole.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="text-[1.25em]"
            >
              <PanelBody role={activeRole} />
            </motion.div>
          ) : (
            <motion.p
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pt-[1.6em] font-mono text-[1.1em] tracking-[0.16em] text-lx-muted uppercase"
            >
              Tap a stakeholder
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

function Links({
  layout,
  uid,
  active,
  reduce,
  className,
}: {
  layout: StageLayout;
  uid: string;
  active: string | null;
  reduce: boolean;
  className?: string;
}) {
  const byId = new Map(layout.nodes.map((n) => [n.id, n]));
  const mobile = layout === MOBILE;
  return (
    <svg
      data-net
      viewBox={`0 0 ${layout.w} ${layout.h}`}
      className={cn("pointer-events-none absolute inset-0 h-full w-full overflow-visible", className)}
      aria-hidden
    >
      <defs>
        {layout.nodes.map((n) => (
          <linearGradient
            key={n.id}
            id={`${uid}-g-${n.id}`}
            gradientUnits="userSpaceOnUse"
            x1={layout.doc.x}
            y1={layout.doc.y}
            x2={n.x}
            y2={n.y}
          >
            <stop offset="0" stopColor="#9F7BFA" />
            <stop offset="0.55" stopColor="#C4A6F7" />
            <stop offset="1" stopColor="#F0A8DD" />
          </linearGradient>
        ))}
        <radialGradient id={`${uid}-p`}>
          <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* faint organic web between stakeholders */}
      {layout.web.map(([a, b, bend], i) => {
        const A = byId.get(a);
        const B = byId.get(b);
        if (!A || !B) return null;
        return (
          <motion.path
            key={`${a}-${b}`}
            d={curve(A, B, bend)}
            fill="none"
            stroke="#B9A2FF"
            strokeWidth={1}
            strokeDasharray="2 6"
            vectorEffect="non-scaling-stroke"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: active && active !== a && active !== b ? 0.15 : 0.6 }}
            transition={{ duration: 0.6, delay: reduce || active !== null ? 0 : 1.8 + i * 0.05 }}
          />
        );
      })}

      {layout.nodes.map((n, i) => {
        const d = curve(layout.doc, n, n.bend);
        const pid = `${uid}-l-${n.id}`;
        const on = active === n.id;
        const dim = active !== null && !on;
        return (
          <g key={n.id}>
            {on && (
              <path
                d={d}
                fill="none"
                stroke="#8B5CF6"
                strokeOpacity={0.16}
                strokeWidth={10}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <motion.path
              id={pid}
              d={d}
              fill="none"
              stroke={`url(#${uid}-g-${n.id})`}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: dim ? 0.22 : 1, strokeWidth: on ? 2.6 : 1.5 }}
              transition={{
                pathLength: { duration: 1.6, ease: EASE, delay: 0.7 + i * 0.09 },
                opacity: { duration: 0.5, delay: active === null && !reduce ? 0.7 + i * 0.09 : 0 },
                strokeWidth: { duration: 0.4 },
              }}
            />
            {!reduce && (
              <g opacity={dim ? 0.2 : 1}>
                <circle r={mobile ? 18 : 9} fill={`url(#${uid}-p)`} opacity="0">
                  <Travel pid={pid} i={i} />
                </circle>
                <circle r={mobile ? 6.5 : 3.2} fill="#7C3AED" opacity="0">
                  <Travel pid={pid} i={i} />
                </circle>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** SMIL motion along the link: scales with the viewBox, cheap, and pausable via pauseAnimations(). */
function Travel({ pid, i }: { pid: string; i: number }) {
  const dur = `${4.2 + ((i * 7) % 5) * 0.55}s`;
  const begin = `${2.4 + ((i * 3) % 7) * 0.45}s`;
  return (
    <>
      <animateMotion
        dur={dur}
        begin={begin}
        repeatCount="indefinite"
        calcMode="spline"
        keyPoints="0;1"
        keyTimes="0;1"
        keySplines="0.45 0 0.35 1"
      >
        <mpath href={`#${pid}`} />
      </animateMotion>
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.8;1" dur={dur} begin={begin} repeatCount="indefinite" />
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */

function StakeholderNode({
  role,
  place,
  mobile,
  index,
  active,
  setActive,
  px,
  py,
  play,
  reduce,
  uid,
}: {
  role: Role;
  place: NodePlacement;
  mobile?: NodePlacement;
  index: number;
  active: string | null;
  setActive: (id: string | null) => void;
  px: MotionValue<number>;
  py: MotionValue<number>;
  play: boolean;
  reduce: boolean;
  uid: string;
}) {
  const tint = TINT[role.tint];
  const Icon = role.icon;
  const on = active === role.id;
  const dim = active !== null && !on;
  const descId = `${uid}-desc-${role.id}`;
  const shift = 12 * place.depth;
  const x = useTransform(px, (v) => v * shift);
  const y = useTransform(py, (v) => v * shift * 0.7);
  const [dur, phase] = place.float;

  return (
    <div
      data-node
      className={cn(
        "absolute top-[var(--my)] left-[var(--mx)] -translate-x-1/2 -translate-y-1/2 sm:top-[var(--y)] sm:left-[var(--x)]",
        on ? "z-30" : "z-20",
        !mobile && "hidden sm:block",
      )}
      style={placeVars(place, mobile)}
    >
      <motion.div style={{ x, y }}>
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.85, y: 14 }}
          animate={{ opacity: dim ? 0.5 : 1, scale: 1, y: 0 }}
          transition={{
            duration: 0.9,
            ease: EASE,
            delay: active === null && !reduce ? 1.1 + index * 0.08 : 0,
            opacity: { duration: 0.4, delay: active === null && !reduce ? 1.1 + index * 0.08 : 0 },
          }}
        >
          <motion.div
            animate={play ? { y: [0, -7, 0, 4, 0] } : { y: 0 }}
            transition={play ? { duration: dur, delay: phase, repeat: Infinity, ease: "easeInOut" } : { duration: 0.6 }}
          >
            <motion.button
              type="button"
              aria-describedby={descId}
              aria-pressed={on}
              onMouseEnter={() => setActive(role.id)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(role.id)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(role.id)}
              animate={on && !reduce ? { y: -4, scale: 1.04 } : { y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: EASE }}
              className={cn(
                "relative flex cursor-pointer items-center gap-[0.55em] rounded-full border border-white/90 py-[0.42em] pr-[1.05em] pl-[0.42em] whitespace-nowrap transition-shadow duration-500 outline-none",
                "focus-visible:ring-2 focus-visible:ring-lx-violet focus-visible:ring-offset-2 focus-visible:ring-offset-lx-canvas",
                tint.bg,
                on ? tint.glow : "shadow-[0_8px_26px_-12px_rgba(76,29,149,0.28)]",
                SIZE[place.size],
              )}
            >
              <span
                className={cn(
                  "grid size-[2.2em] place-items-center rounded-full bg-white/90 shadow-[0_1px_2px_rgba(33,26,53,0.06)]",
                  tint.ink,
                )}
              >
                <Icon className="size-[1.05em]" strokeWidth={1.8} aria-hidden />
              </span>
              <span className="flex flex-col items-start leading-none">
                <span className="text-[1.02em] font-medium tracking-[-0.01em] text-lx-ink">{role.title}</span>
                {place.size === "lg" && (
                  <span className="mt-[0.4em] font-mono text-[0.62em] tracking-[0.12em] text-lx-muted uppercase">
                    {role.focus[0]}
                  </span>
                )}
              </span>
              <span id={descId} className="sr-only">
                {`Reads first: ${role.focus.join(", ")}`}
              </span>
            </motion.button>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* desktop panel */}
      <AnimatePresence>
        {on && (
          <motion.div
            aria-hidden
            data-testid={`panel-${role.id}`}
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE }}
            className={cn(
              "pointer-events-none absolute z-40 hidden sm:block",
              place.side === "left" && "top-[calc(100%+0.9em)] right-0 origin-top-right",
              place.side === "right" && "top-[calc(100%+0.9em)] left-0 origin-top-left",
              place.side === "above-right" && "bottom-[calc(100%+0.9em)] left-[60%] origin-bottom-left",
            )}
          >
            <PanelBody role={role} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PanelBody({ role }: { role: Role }) {
  const tint = TINT[role.tint];
  return (
    <div className="w-[15.5em] rounded-[1.1em] border border-white bg-white/90 p-[1em] text-left shadow-[0_24px_60px_-24px_rgba(76,29,149,0.4)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[0.62em] tracking-[0.16em] text-lx-muted uppercase">{role.title} reads first</span>
        <span className="size-[0.55em] rounded-full" style={{ background: tint.hex }} />
      </div>
      <ul className="mt-[0.7em] space-y-[0.35em]">
        {role.focus.map((f, i) => (
          <li key={f} className="flex items-center gap-[0.55em] text-[0.92em] font-medium tracking-[-0.01em] text-lx-ink">
            <span className="font-mono text-[0.7em] text-lx-violet/70">0{i + 1}</span>
            {f}
          </li>
        ))}
      </ul>
      <div className="mt-[0.85em] flex items-center gap-[0.45em] border-t border-lx-line pt-[0.65em] font-mono text-[0.6em] tracking-[0.12em] text-lx-violet uppercase">
        <span className="size-[0.55em] rounded-full bg-lx-violet" />
        Same source · 0 facts changed
      </div>
    </div>
  );
}
