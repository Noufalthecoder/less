"use client";

import { FileText, Network, ScanSearch } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const TABS = [
  { seg: "", label: "Overview", icon: FileText },
  { seg: "intelligence", label: "Intelligence", icon: Network },
  { seg: "friction", label: "Friction", icon: ScanSearch },
] as const;

/** Overview · Intelligence · Friction sub-navigation for a document. */
export function DocTabs({ docId, counts }: { docId: string; counts?: Partial<Record<"intelligence" | "friction", number>> }) {
  const pathname = usePathname() ?? "";
  const base = `/app/documents/${encodeURIComponent(docId)}`;
  return (
    <nav aria-label="Document views" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]">
      {TABS.map(({ seg, label, icon: Icon }) => {
        const href = seg ? `${base}/${seg}` : base;
        const active = seg ? pathname.startsWith(href) : pathname === base || pathname === `${base}/`;
        const count = seg ? counts?.[seg] : undefined;
        return (
          <Link
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-2 sm:px-3 text-[13.5px] font-medium transition-colors",
              "focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/60",
              active ? "border-lx-accent text-lx-ink" : "border-transparent text-lx-muted hover:text-lx-ink",
            )}
          >
            <Icon className={cn("size-4", active ? "text-lx-accent-ink" : "text-lx-muted")} aria-hidden />
            {label}
            {count != null && (
              <span className="rounded-full bg-lx-cream px-1.5 py-px text-[10.5px] text-lx-ink/70 tabular-nums">{count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
