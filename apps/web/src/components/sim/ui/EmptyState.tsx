import * as React from "react";
import { cn } from "@/lib/utils";

/** Calm empty/placeholder state for lists and panels. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {icon && <div className="mb-3 grid size-10 place-items-center rounded-full bg-lx-cream text-lx-accent-ink [&_svg]:size-5">{icon}</div>}
      <p className="text-sm font-semibold text-lx-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-lx-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
