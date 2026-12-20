"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { SimButton, simButton } from "@/components/sim/ui/Button";
import { focusRing } from "@/components/sim/ui/tokens";
import { TopBarActions } from "@/components/sim/ui/TopBarActions";

import { DocTabs } from "./DocTabs";

/** Aliases of the shared recipes (kept for existing imports). */
export const FOCUS_RING = focusRing;
export const BTN_PRIMARY = simButton({ variant: "primary" });
export const BTN_SECONDARY = simButton({ variant: "outline" });

/** Title block + Overview · Furrow AI Analysis tabs shared by every document page. */
export function DocHeader({
  docId,
  title,
  meta,
  badge,
  generateHref,
  generate,
  counts,
  showTabs = true,
}: {
  docId: string;
  title: string;
  meta: ReactNode;
  badge?: ReactNode;
  generateHref?: string;
  /** Custom top-bar action (e.g. the Generate dialog trigger); wins over `generateHref`. */
  generate?: ReactNode;
  counts?: Partial<Record<"furrow", number>>;
  showTabs?: boolean;
}) {
  return (
    <div className="mb-6">
      {generate ? (
        <TopBarActions>{generate}</TopBarActions>
      ) : generateHref && (
        <TopBarActions>
          <SimButton asChild size="sm" variant="primary">
            <Link href={generateHref}>
              <Sparkles aria-hidden /> <span className="hidden sm:inline">Generate brochure</span>
              <span className="sm:hidden">Generate</span>
            </Link>
          </SimButton>
        </TopBarActions>
      )}
      <div className="min-w-0">
        <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-accent-ink">Document</div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-lx-ink sm:text-2xl">{title}</h1>
          {badge}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-lx-muted">{meta}</div>
      </div>
      {showTabs && (
        <div className="mt-4 border-b border-lx-line">
          <DocTabs docId={docId} counts={counts} />
        </div>
      )}
    </div>
  );
}
