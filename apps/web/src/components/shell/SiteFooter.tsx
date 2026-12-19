import Link from "next/link";
import { Wordmark } from "./Wordmark";

const LINKS = [
  { href: "/demo", label: "Live demo" },
  { href: "/documents", label: "Open app" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#open-source", label: "Open source" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-paper">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <Wordmark />
          <p className="text-sm text-muted-foreground">Less content to navigate. More clarity to decide.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="rounded-sm text-muted-foreground hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Open source · Built on local models</p>
      </div>
    </footer>
  );
}
