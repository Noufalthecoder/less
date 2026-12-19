"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { SimButton } from "@/components/sim/ui/Button";
import { TopBarActions } from "@/components/sim/ui/TopBarActions";
import { cn } from "@/lib/utils";

import { DocTabs } from "./DocTabs";

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40 focus-visible:ring-offset-1 focus-visible:ring-offset-white";

export const BTN_PRIMARY = cn(
  "inline-flex h-9 items-center gap-2 rounded-lg bg-lx-ink px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-lx-ink/90 disabled:opacity-50",
  FOCUS_RING,
);
export const BTN_SECONDARY = cn(
  "inline-flex h-9 items-center gap-2 rounded-lg border border-lx-line bg-white px-3.5 text-[13px] font-medium text-lx-ink transition-colors hover:bg-lx-canvas disabled:opacity-50",
  FOCUS_RING,
);

/** Title block + Overview · Furrow Analysis tabs shared by every document page. */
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
