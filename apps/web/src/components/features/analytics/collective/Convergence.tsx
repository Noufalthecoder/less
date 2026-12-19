"use client";

import { motion } from "motion/react";
import { useReduceMotion } from "@/components/home/motion";
import { roleById, TINT } from "@/components/home/roles";
import { RoleChip } from "@/components/sim/ui";
import { ROLE_IDS, ROLE_LABEL } from "@/lib/sim/seed";
import type { CollectiveView } from "./model";

const W = 1000;
const H = 380;
const EASE = [0.2, 0.7, 0.2, 1] as const;

const SHORT: Record<string, string> = { ceo: "CEO", cfo: "CFO", cto: "CTO", pm: "PM", procurement: "Proc.", ops: "Ops" };

function curve(ax: number, ay: number, bx: number, by: number) {
  const mx = (ax + bx) / 2;
  return `M ${ax} ${ay} C ${mx} ${ay}, ${mx} ${by}, ${bx} ${by}`;
}

/**
 * Pastel role nodes → requirements / evidence / questions → shared decision readiness.
 * A calmer, static-first sibling of the landing page's Collective field.
 */
export function Convergence({ view }: { view: CollectiveView }) {
  const reduce = useReduceMotion();
  const roles = ROLE_IDS.map((id, i) => ({ id, x: 96, y: 40 + i * 60, tint: TINT[roleById(id).tint] }));
  const concepts = [
    { id: "req", label: "Requirements", value: `${view.counts.addressed}/${view.counts.requirements}`, note: "addressed", y: 90 },
    { id: "ev", label: "Evidence", value: String(view.counts.evidence), note: "source passages", y: 190 },
    { id: "q", label: "Questions", value: String(view.unanswered.length), note: "still open", y: 290 },
  ];
  const cx = 470;
  const meter = { x: 840, y: 190, r: 78 };
  const circ = 2 * Math.PI * meter.r;
  const pctValue = Math.round(view.readiness * 100);

  const draw = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { pathLength: 0, opacity: 0 },
          animate: { pathLength: 1, opacity: 1 },
          transition: { duration: 1.1, ease: EASE, delay },
        };

  return (
    <>
      <div className="hidden md:block">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-labelledby="conv-title conv-desc">
          <title id="conv-title">Stakeholder convergence</title>
          <desc id="conv-desc">
            Six stakeholders feed requirements, evidence and questions into a shared decision readiness of {pctValue} percent.
          </desc>
          <defs>
            <radialGradient id="conv-core" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.6" stopColor="#FFF4D9" />
              <stop offset="1" stopColor="#FFE7D6" stopOpacity="0.4" />
            </radialGradient>
          </defs>

          {roles.map((r, i) =>
            concepts.map((c, j) => (
              <motion.path
                key={`${r.id}-${c.id}`}
                d={curve(r.x + 24, r.y, cx - 92, c.y)}
                stroke={r.tint.hex}
                strokeWidth={j === 0 ? 1.4 : 1}
                strokeOpacity={j === 0 ? 0.75 : 0.4}
                fill="none"
                strokeLinecap="round"
                {...draw(0.1 + i * 0.05 + j * 0.04)}
              />
            )),
          )}
          {concepts.map((c, j) => (
            <motion.path
              key={`c-${c.id}`}
              d={curve(cx + 92, c.y, meter.x - meter.r - 8, meter.y)}
              stroke="#F6A98E"
              strokeWidth={1.6}
              fill="none"
              strokeLinecap="round"
              {...draw(0.7 + j * 0.08)}
            />
          ))}

          {roles.map((r) => (
            <g key={r.id}>
              <circle cx={r.x} cy={r.y} r={23} fill={r.tint.hex} fillOpacity={0.35} stroke={r.tint.hex} strokeOpacity={0.9} />
              <text x={r.x} y={r.y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="#1E1914">
                {SHORT[r.id]}
              </text>
              <text x={r.x - 34} y={r.y + 4} textAnchor="end" fontSize={11} fill="#6E665C">
                {view.byRole[r.id].open ? `${view.byRole[r.id].open} open` : "covered"}
              </text>
            </g>
          ))}

          {concepts.map((c) => (
            <g key={c.id}>
              <rect x={cx - 92} y={c.y - 30} width={184} height={60} rx={14} fill="#FFFFFF" stroke="#F0E6D2" />
              <text x={cx - 76} y={c.y - 6} fontSize={11} fill="#6E665C" letterSpacing="0.06em">
                {c.label.toUpperCase()}
              </text>
              <text x={cx - 76} y={c.y + 17} fontSize={20} fontWeight={600} fill="#1E1914">
                {c.value}
                <tspan fontSize={11} fontWeight={400} fill="#6E665C" dx={6}>
                  {c.note}
                </tspan>
              </text>
            </g>
          ))}

          <circle cx={meter.x} cy={meter.y} r={meter.r + 26} fill="url(#conv-core)" />
          <circle cx={meter.x} cy={meter.y} r={meter.r} fill="#FFFFFF" stroke="#F0E6D2" strokeWidth={10} />
          <motion.circle
            cx={meter.x}
            cy={meter.y}
            r={meter.r}
            fill="none"
            stroke="#EB5027"
            strokeWidth={10}
            strokeLinecap="round"
            transform={`rotate(-90 ${meter.x} ${meter.y})`}
            strokeDasharray={circ}
            initial={reduce ? false : { strokeDashoffset: circ }}
            animate={{ strokeDashoffset: circ * (1 - view.readiness) }}
            transition={{ duration: 1.2, ease: EASE, delay: 0.9 }}
          />
          <text x={meter.x} y={meter.y + 6} textAnchor="middle" fontSize={30} fontWeight={600} fill="#1E1914">
            {pctValue}%
          </text>
          <text x={meter.x} y={meter.y + 26} textAnchor="middle" fontSize={10.5} fill="#6E665C" letterSpacing="0.06em">
            READINESS
          </text>
          <text x={meter.x} y={meter.y + meter.r + 44} textAnchor="middle" fontSize={13} fontWeight={600} fill="#1E1914">
            Shared decision readiness
          </text>
          <text x={meter.x} y={meter.y + meter.r + 62} textAnchor="middle" fontSize={11} fill="#6E665C">
            from requirement coverage · indicative
          </text>
        </svg>
      </div>

      {/* Mobile: the same flow, stacked */}
      <div className="space-y-4 md:hidden">
        <div className="flex flex-wrap gap-1.5">
          {ROLE_IDS.map((id) => (
            <RoleChip key={id} role={id} size="xs" label={`${ROLE_LABEL[id]} · ${view.byRole[id].open ? `${view.byRole[id].open} open` : "covered"}`} />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {concepts.map((c) => (
            <div key={c.id} className="rounded-lg border border-lx-line bg-white px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-[0.06em] text-lx-muted">{c.label}</p>
              <p className="text-lg font-semibold tabular-nums text-lx-ink">{c.value}</p>
              <p className="text-[10.5px] leading-tight text-lx-muted">{c.note}</p>
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold text-lx-ink">Shared decision readiness</span>
            <span className="font-semibold tabular-nums text-lx-ink">{pctValue}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-lx-line" aria-hidden>
            <div className="h-full rounded-full bg-lx-accent" style={{ width: `${pctValue}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-lx-muted">From requirement coverage · indicative</p>
        </div>
      </div>
    </>
  );
}
