"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Wordmark } from "./Wordmark";

const LINKS = [
  { href: "/documents", label: "Documents" },
  { href: "/demo", label: "Demo" },
];

/** Top bar shared by the app routes (/documents, /studio/*). Height: 3.5rem. */
export function AppNav() {
  const pathname = usePathname() ?? "";
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border bg-white/90 backdrop-blur">
      <nav aria-label="App" className="mx-auto flex h-full max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <Wordmark />
        <ul className="flex items-center gap-1 text-sm">
          {LINKS.map((l) => {
            const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx",
                    active ? "bg-lx-soft text-lx-strong" : "text-muted-foreground hover:bg-muted hover:text-ink",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <span className="ml-auto hidden font-mono text-[11px] uppercase tracking-wider text-muted-foreground sm:inline">
          local models · open source
        </span>
      </nav>
    </header>
  );
}
