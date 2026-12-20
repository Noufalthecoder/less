"use client";

/**
 * The agent-cursor swarm from the Generate flow, shown while a live brochure is being written.
 * The live job has no fixed length, so the swarm loops until the brochure is ready.
 */
import { Loader2 } from "lucide-react";
import { useReducedMotion } from "motion/react";
import * as React from "react";

import { SWARM_MS, SwarmStage } from "@/components/features/generate/SwarmStage";
import { ZH_ROLES } from "@/lib/sim/zenohosp/constants";

const ROLES = ZH_ROLES.slice(0, 3);

export function LiveSwarm({ title }: { title: string }) {
  const reduce = useReducedMotion() ?? false;
  const [t, setT] = React.useState(0);

  React.useEffect(() => {
    if (reduce) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setT((now - start) % (SWARM_MS + 1500));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  return (
    <div className="space-y-4" data-testid="live-swarm">
      <div className="flex items-center gap-3">
        <Loader2 className="size-5 animate-spin text-lx-muted" aria-hidden />
        <div>
          <h1 className="text-lg font-semibold text-lx-ink">Generating {title}</h1>
          <p className="text-sm text-lx-muted">Agents are writing, citing and laying out each page. The slideshow opens when it is done.</p>
        </div>
      </div>
      <SwarmStage
        t={Math.min(t, SWARM_MS)}
        roles={ROLES}
        keywords={[]}
        reduce={reduce}
        outputs={ROLES.map((r) => ({ id: r.id, node: <span className="text-[12px] text-lx-muted">{r.label} brochure in progress…</span> }))}
      />
    </div>
  );
}
