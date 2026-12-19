import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Tiny uppercase mono annotation — the page's recurring "margin note" voice. */
export function MonoTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("font-mono text-[10px] leading-none font-medium tracking-[0.16em] text-lx-muted uppercase", className)}>
      {children}
    </span>
  );
}

/** Skeleton text lines for paper documents. Widths are percentages. */
export function SkeletonLines({
  widths,
  className,
  barClassName,
}: {
  widths: number[];
  className?: string;
  barClassName?: string;
}) {
  return (
    <div aria-hidden className={cn("space-y-[7px]", className)}>
      {widths.map((w, i) => (
        <div key={i} className={cn("h-[5px] rounded-full bg-lx-ink/[0.07]", barClassName)} style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

/** A sheet of paper: white, softly lifted, hairline edge. */
export function Paper({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative rounded-[18px] bg-white shadow-[0_1px_0_0_rgba(240,230,210,1),0_0_0_1px_rgba(240,230,210,0.9),0_40px_80px_-36px_rgba(120,56,20,0.28),0_12px_24px_-16px_rgba(120,56,20,0.12)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Quiet browser / app window chrome. */
export function WindowFrame({
  children,
  url,
  className,
  bodyClassName,
}: {
  children: ReactNode;
  url: string;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[22px] bg-white/90 shadow-[0_0_0_1px_rgba(240,230,210,1),0_60px_120px_-50px_rgba(120,56,20,0.35),0_20px_40px_-24px_rgba(120,56,20,0.18)] backdrop-blur",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b border-lx-line/80 bg-lx-canvas/80 px-4 py-3">
        <div aria-hidden className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-[#FFD9CC]" />
          <span className="size-2.5 rounded-full bg-[#FFE9A8]" />
          <span className="size-2.5 rounded-full bg-[#FFD9CC]" />
        </div>
        <div className="mx-auto flex min-w-0 items-center gap-2 rounded-full bg-white px-3 py-1 font-mono text-[10.5px] text-lx-muted shadow-[0_0_0_1px_rgba(240,230,210,1)]">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-lx-accent-bright" />
          <span className="truncate">{url}</span>
        </div>
        <div aria-hidden className="w-[42px]" />
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

/** Shared section intro: eyebrow, editorial headline, supporting copy. */
export const HEADLINE = "text-[2.75rem] sm:text-6xl md:text-7xl font-semibold tracking-[-0.045em] leading-[0.95]";
export const CONTAINER = "relative mx-auto max-w-[1320px] px-6 md:px-10";
export const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 focus-visible:ring-offset-white";
