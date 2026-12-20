"use client";

import { ChevronRight, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { TopBarSlotTarget } from "@/components/sim/ui/TopBarActions";
import { useSimHydrated, useSimStore } from "@/lib/sim/store";
import { ZH_FOLDER_ID, zhBrochureName } from "@/lib/sim/zenohosp/constants";

import { breadcrumbFor } from "./nav";

export function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname() ?? "/app";
  const hydrated = useSimHydrated();
  const client = useSimStore((s) => s.zenohosp.generation?.client);
  // After hydration the ZenoHosp folder shows as "ZenoHosp_<client>", as in the folder list.
  const crumbs = breadcrumbFor(pathname, hydrated && client ? { [ZH_FOLDER_ID]: zhBrochureName(client) } : {});
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-lx-line bg-lx-canvas/90 px-4 backdrop-blur sm:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        className="-ml-1 grid size-8 place-items-center rounded-lg text-lx-ink hover:bg-white lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
        aria-label="Open navigation"
      >
        <Menu className="size-4" aria-hidden />
      </button>
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1 text-[13px]">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <li key={`${c.href}-${i}`} className={i === 0 ? "hidden shrink-0 items-center gap-1 sm:flex" : "flex min-w-0 items-center gap-1"}>
                {i > 0 && <ChevronRight aria-hidden className={i === 1 ? "hidden size-3.5 shrink-0 text-lx-muted/60 sm:block" : "size-3.5 shrink-0 text-lx-muted/60"} />}
                {last ? (
                  <span aria-current="page" className="truncate font-medium text-lx-ink">
                    {c.label}
                  </span>
                ) : (
                  <Link href={c.href} className="truncate text-lx-muted hover:text-lx-ink">
                    {c.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <TopBarSlotTarget className="flex shrink-0 items-center gap-2" />
    </header>
  );
}
