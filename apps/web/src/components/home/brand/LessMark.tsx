import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * LESS. symbol — one source point fanning into three overlapping lenses ("one source, many views").
 * Overlaps deepen where views agree. `bare` drops the source point (for large decorative use). Pure SVG, scales with font-size via `className` (default 1em).
 */
export function LessMark({
  className,
  title,
  bare = false,
  onDark = false,
}: {
  className?: string;
  title?: string;
  bare?: boolean;
  /** Light source point, for dark backgrounds. */
  onDark?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const petal = "M20 35 C 12.5 27, 12.5 15, 20 5 C 27.5 15, 27.5 27, 20 35 Z";
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("h-[1em] w-[1em] shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={`${id}-a`} x1="20" y1="5" x2="20" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3CC6D9" />
          <stop offset="1" stopColor="#0F9AB3" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="20" y1="5" x2="20" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E2F4F7" />
          <stop offset="1" stopColor="#B6E2EA" />
        </linearGradient>
        <linearGradient id={`${id}-c`} x1="20" y1="5" x2="20" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#D6F0F4" />
          <stop offset="1" stopColor="#B6E2EA" />
        </linearGradient>
      </defs>
      <path d={petal} transform="rotate(-38 20 35) translate(0 1.5) scale(1 0.96)" fill={`url(#${id}-b)`} opacity="0.9" />
      <path d={petal} transform="rotate(38 20 35) translate(0 1.5) scale(1 0.96)" fill={`url(#${id}-c)`} opacity="0.9" />
      <path d={petal} fill={`url(#${id}-a)`} opacity="0.92" />
      {!bare && (
        <>
          <circle cx="20" cy="35" r="3.1" fill={onDark ? "#FFFFFF" : "#151823"} />
          <circle cx="20" cy="35" r="1.1" fill={onDark ? "#151823" : "#F7F8FA"} />
        </>
      )}
    </svg>
  );
}

/** Mark + "LESS." wordmark with an orange-red period. */
export function LessLogo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.45em] font-semibold tracking-[-0.04em] text-[#151823]", className)}>
      <LessMark className={cn("text-[1.45em]", markClassName)} />
      <span>
        LESS<span className="text-[#0F9AB3]">.</span>
      </span>
    </span>
  );
}
