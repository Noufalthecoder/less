import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "./Wordmark";

const LINKS = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#open-source", label: "Open source" },
  { href: "/demo", label: "Demo" },
];

const focus = "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx focus-visible:ring-offset-2";

/** Sticky marketing nav for the landing page. */
export function SiteNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
      <nav aria-label="Primary" className="mx-auto flex h-14 max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <Wordmark />
        <ul className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={`${focus} transition-colors hover:text-ink`}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <Link href="/documents" className={`${focus} hidden text-sm font-medium text-ink hover:text-lx sm:inline`}>
            Open app
          </Link>
          <Link
            href="/demo"
            className={`${focus} inline-flex h-9 items-center gap-1.5 rounded-md bg-ink px-3 text-sm font-medium text-white transition-colors hover:bg-lx-strong sm:px-4`}
          >
            <span className="sm:hidden">Live demo</span>
            <span className="hidden sm:inline">Try the live demo</span>
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </nav>
    </header>
  );
}
