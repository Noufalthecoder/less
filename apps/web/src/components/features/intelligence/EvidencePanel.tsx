"use client";

import { AlertTriangle, ArrowUpRight, Link2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { BROCHURE_V1 } from "@/lib/sim/seed/brochure";
import { cn } from "@/lib/utils";

import { CHUNKS_BY_ID, FRICTION_FINDINGS } from "./data";
import { FOCUS_RING } from "./DocHeader";
import { validateEvidence } from "./evidence";
import { Mono } from "./SourceSheet";

/** Evidence validation (§5.3): generated claims linked to source, exact figures verified, unsupported source claims. */
export function EvidencePanel({ docId }: { docId: string }) {
  const ev = useMemo(() => validateEvidence(BROCHURE_V1, CHUNKS_BY_ID), []);
  const sourceUnsupported = FRICTION_FINDINGS.filter((f) => f.category === "missing_evidence");
  const linkedPct = ev.claims ? Math.round((ev.linked / ev.claims) * 100) : 0;
  const figPct = ev.figures ? Math.round((ev.figuresVerified / ev.figures) * 100) : 0;

  return (
    <section aria-labelledby="ev-h" className="rounded-xl border border-lx-line bg-white">
      <header className="flex items-center justify-between gap-2 border-b border-lx-line px-4 py-3">
        <h3 id="ev-h" className="text-[14px] font-semibold text-lx-ink">
          Evidence validation
        </h3>
        <Mono>Brochure v1 vs source</Mono>
      </header>
      <dl className="grid grid-cols-2 divide-x divide-lx-line border-b border-lx-line">
        <div className="px-4 py-3">
          <dt className="flex items-center gap-1.5 text-[11.5px] text-lx-muted">
            <Link2 className="size-3.5" aria-hidden /> Claims linked
          </dt>
          <dd className="mt-1 text-[22px] leading-none font-semibold text-lx-ink tabular-nums">
            {ev.linked}
            <span className="text-[13px] font-normal text-lx-muted">/{ev.claims}</span>
          </dd>
          <Meter pct={linkedPct} label={`${linkedPct}% of generated claims cite a source passage`} />
        </div>
        <div className="px-4 py-3">
          <dt className="flex items-center gap-1.5 text-[11.5px] text-lx-muted">
            <ShieldCheck className="size-3.5" aria-hidden /> Figures verified
          </dt>
          <dd className="mt-1 text-[22px] leading-none font-semibold text-lx-ink tabular-nums">
            {ev.figuresVerified}
            <span className="text-[13px] font-normal text-lx-muted">/{ev.figures}</span>
          </dd>
          <Meter pct={figPct} label={`${figPct}% of figures found in their cited passage`} />
        </div>
      </dl>

      <div className="space-y-3 px-4 py-3.5">
        <div>
          <p className="text-[12.5px] font-medium text-lx-ink">Unsupported generated claims</p>
          <p className="mt-0.5 text-[12px] text-lx-muted">
            {ev.unsupported.length === 0 ? "None — every factual block in v1 cites at least one passage." : `${ev.unsupported.length} blocks cite no passage.`}
          </p>
        </div>
        {ev.needsReview.length > 0 && (
          <div>
            <p className="text-[12.5px] font-medium text-lx-ink">Figure not found in its cited passage</p>
            <ul className="mt-1 space-y-1">
              {ev.needsReview.map((c) => (
                <li key={c.blockId} className="flex items-start gap-2 text-[12px] leading-snug text-lx-muted">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[#B07A10]" aria-hidden />
                  <span>
                    <span className="font-medium text-lx-ink tabular-nums">{c.unverified.join(", ")}</span> on “{c.pageTitle}” — check the citation before
                    publishing.
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <p className="text-[12.5px] font-medium text-lx-ink">Source claims without evidence</p>
          <ul className="mt-1 space-y-1">
            {sourceUnsupported.map((f) => (
              <li key={f.id}>
                <Link
                  href={`/app/documents/${encodeURIComponent(docId)}/friction?finding=${f.id}`}
                  className={cn("group flex items-start gap-2 rounded text-[12px] leading-snug text-lx-muted hover:text-lx-ink", FOCUS_RING)}
                >
                  <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#D7261E]" />
                  <span className="flex-1">{f.title}</span>
                  <ArrowUpRight className="size-3.5 shrink-0 opacity-50 group-hover:opacity-100" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="border-t border-lx-line pt-3 text-[11.5px] leading-snug text-lx-muted">
          Stated facts, inferred recommendations and missing information are kept distinct. Figures are matched by value, so ₹4,50,000 and ₹4.5 lakh count as
          the same amount.
        </p>
      </div>
    </section>
  );
}

function Meter({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="mt-2">
      <div className="h-1 overflow-hidden rounded-full bg-lx-line" role="img" aria-label={label}>
        <div className="h-full rounded-full bg-[#58A271]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
