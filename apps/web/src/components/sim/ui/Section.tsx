import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * White card with an optional header row. The building block of every /app screen.
 * `flush` removes body padding (for tables/lists that run edge to edge).
 */
export function Section({
  title,
  description,
  actions,
  badge,
  children,
  className,
  bodyClassName,
  flush,
  as: Tag = "section",
  id,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** e.g. <DemoDataBadge/> next to the title. */
  badge?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  flush?: boolean;
  as?: "section" | "div" | "article";
  id?: string;
}) {
  const headingId = React.useId();
  return (
    <Tag id={id} aria-labelledby={title ? headingId : undefined} className={cn("rounded-xl border border-lx-line bg-white", className)}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 border-b border-lx-line px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {title && (
                <h2 id={headingId} className="text-sm font-semibold text-lx-ink">
                  {title}
                </h2>
              )}
              {badge}
            </div>
            {description && <p className="mt-0.5 text-[13px] leading-snug text-lx-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn(!flush && "p-5", bodyClassName)}>{children}</div>
    </Tag>
  );
}
