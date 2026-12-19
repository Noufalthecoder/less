"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: React.ReactNode;
  count?: number;
  disabled?: boolean;
}

/**
 * Accessible tabs (WAI-ARIA tablist, roving tabindex, ←/→/Home/End). Controlled.
 *
 *   <Tabs items={[{id:"v1",label:"v1"},{id:"v2",label:"v2"}]} value={tab} onValueChange={setTab} />
 *   <TabPanel id="v1" value={tab}>…</TabPanel>
 *
 * `idBase` links tabs and panels; pass the same value to TabPanel when there are several Tabs on a page.
 */
export function Tabs({
  items,
  value,
  onValueChange,
  idBase = "tabs",
  variant = "underline",
  className,
  "aria-label": ariaLabel,
}: {
  items: TabItem[];
  value: string;
  onValueChange: (id: string) => void;
  idBase?: string;
  variant?: "underline" | "pill";
  className?: string;
  "aria-label"?: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = items.map((t, i) => (t.disabled ? -1 : i)).filter((i) => i >= 0);

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const pos = enabled.indexOf(index);
    let next: number | undefined;
    if (e.key === "ArrowRight") next = enabled[(pos + 1) % enabled.length];
    else if (e.key === "ArrowLeft") next = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === "Home") next = enabled[0];
    else if (e.key === "End") next = enabled[enabled.length - 1];
    if (next === undefined) return;
    e.preventDefault();
    const t = items[next];
    if (t) {
      onValueChange(t.id);
      refs.current[next]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex max-w-full items-center overflow-x-auto",
        variant === "underline" ? "gap-5 border-b border-lx-line" : "gap-1 rounded-lg bg-lx-canvas p-1 ring-1 ring-inset ring-lx-line",
        className,
      )}
    >
      {items.map((t, i) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${idBase}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`${idBase}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            disabled={t.disabled}
            onClick={() => onValueChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40 disabled:opacity-40",
              variant === "underline"
                ? cn("-mb-px border-b-2 py-2.5", selected ? "border-lx-ink text-lx-ink" : "border-transparent text-lx-muted hover:text-lx-ink")
                : cn("rounded-md px-3 py-1.5", selected ? "bg-white text-lx-ink shadow-[0_1px_2px_rgba(30,25,20,0.08)]" : "text-lx-muted hover:text-lx-ink"),
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", selected ? "bg-lx-cream text-lx-ink" : "bg-lx-canvas text-lx-muted")}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({
  id,
  value,
  idBase = "tabs",
  children,
  className,
}: {
  id: string;
  value: string;
  idBase?: string;
  children: React.ReactNode;
  className?: string;
}) {
  if (id !== value) return null;
  return (
    <div role="tabpanel" id={`${idBase}-panel-${id}`} aria-labelledby={`${idBase}-tab-${id}`} tabIndex={0} className={cn("focus-visible:outline-none", className)}>
      {children}
    </div>
  );
}
