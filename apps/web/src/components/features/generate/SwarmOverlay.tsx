"use client";

/**
 * Full-screen "agents are writing your brochures" moment for the live workspace. It plays while the real
 * generation job runs (the caller decides when to mount it), looping the agent-swarm scene so it stays alive
 * however long the job takes. The scene is the same simulation used by /app/brochures/generating.
 */
import { useEffect, useMemo, useState } from "react";

import { useReduceMotion } from "@/components/home/motion";
import { ZH_ROLE_BY_ID, type ZhRole, type ZhRoleId } from "@/lib/sim/zenohosp/constants";

import { CARD_STAGGER, RoleProgress } from "./GeneratingScreen";
import { SWARM_MS, SwarmStage } from "./SwarmStage";

const HOLD_MS = 1500; // rest on the finished scene before the loop restarts
const LOOP_MS = SWARM_MS + HOLD_MS;

export function SwarmOverlay({
  roleIds,
  keywords,
  docName,
  onSkip,
}: {
  roleIds: string[];
  keywords: string[];
  docName: string;
  onSkip: () => void;
}) {
  const reduce = useReduceMotion();
  const [t, setT] = useState(0);

  const roles = useMemo<ZhRole[]>(() => {
    const picked = [...new Set(roleIds)].map((id) => ZH_ROLE_BY_ID[id as ZhRoleId]).filter((r): r is ZhRole => !!r);
    return picked.length ? picked : [ZH_ROLE_BY_ID.general];
  }, [roleIds]);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => setT((performance.now() - start) % LOOP_MS), 50);
    return () => window.clearInterval(id);
  }, []);

  // Lock page scroll behind the overlay.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const n = roles.length;
  const labels = roles.map((r) => r.label).join(" · ");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Generating brochures"
      data-testid="swarm-overlay"
      className="fixed inset-0 z-[70] overflow-y-auto bg-white"
    >
      <div className="mx-auto flex min-h-full max-w-[1280px] flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-[12px] font-medium text-lx-muted">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-lx-accent/60" />
              <span className="relative inline-flex size-2 rounded-full bg-lx-accent" />
            </span>
            Generating
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="rounded text-[12.5px] text-lx-muted underline-offset-4 hover:text-lx-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
          >
            Hide
          </button>
        </div>

        <div className="mt-6 text-center" aria-live="polite">
          <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.03em] text-balance text-lx-ink sm:text-[30px]">
            The agents are writing {n > 1 ? `${n} brochures` : "your brochure"}
          </h1>
          <p className="mt-1.5 text-[13.5px] text-lx-muted">
            Reading <span className="font-medium text-lx-ink">{docName}</span> for {labels}
          </p>
        </div>

        <div className="mt-5 flex flex-1 flex-col items-center">
          <div className="relative w-full">
            <SwarmStage
              t={t}
              roles={roles}
              keywords={keywords}
              reduce={reduce}
              outputs={roles.map((r, i) => ({ id: r.id, node: <RoleProgress role={r} t={t - i * CARD_STAGGER} reduce={reduce} /> }))}
            />
          </div>
        </div>

        <p className="mt-8 text-center text-[11.5px] text-lx-muted">
          A preview of how the agents work. Your real brochures appear here the moment they are ready.
        </p>
      </div>
    </div>
  );
}
