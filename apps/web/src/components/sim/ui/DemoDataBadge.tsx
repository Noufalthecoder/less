import { cn } from "@/lib/utils";

/**
 * The one consistent marker for simulated data. REQUIRED next to any simulated metric,
 * chart, reader activity or insight (honesty rule for the pitch).
 */
export function DemoDataBadge({ className, label = "Demo data" }: { className?: string; label?: string }) {
  return (
    <span
      title="Simulated for this demo — not real customer data"
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-lx-muted/40 bg-white px-1.5 py-px text-[10px] font-medium uppercase leading-4 tracking-[0.06em] text-lx-muted",
        className,
      )}
    >
      <span aria-hidden className="size-1 rounded-full bg-lx-muted/60" />
      {label}
    </span>
  );
}
