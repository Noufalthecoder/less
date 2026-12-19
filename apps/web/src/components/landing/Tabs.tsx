"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: string;
  panel: React.ReactNode;
}

/**
 * WAI-ARIA tabs with automatic activation: Left/Right arrows move (and wrap),
 * Home/End jump to the ends, only the selected tab is in the tab order.
 */
export function Tabs({
  items,
  label,
  defaultId,
  className,
}: {
  items: TabItem[];
  label: string;
  defaultId?: string;
  className?: string;
}) {
  const baseId = React.useId();
  const [selected, setSelected] = React.useState(defaultId ?? items[0]?.id);
  const refs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const focusIndex = (i: number) => {
    const item = items[(i + items.length) % items.length];
    if (!item) return;
    setSelected(item.id);
    refs.current[item.id]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        focusIndex(i + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        focusIndex(i - 1);
        break;
      case "Home":
        focusIndex(0);
        break;
      case "End":
        focusIndex(items.length - 1);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={label}
        className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-border bg-white p-1"
      >
        {items.map((t, i) => {
          const active = t.id === selected;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`${baseId}-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx",
                active ? "bg-ink text-white" : "text-muted-foreground hover:bg-muted hover:text-ink",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {items.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${baseId}-panel-${t.id}`}
          aria-labelledby={`${baseId}-tab-${t.id}`}
          hidden={t.id !== selected}
          tabIndex={0}
          className="mt-6 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx"
        >
          {t.panel}
        </div>
      ))}
    </div>
  );
}
