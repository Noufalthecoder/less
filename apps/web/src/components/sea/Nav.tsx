import Link from "next/link";

import { LessMark } from "@/components/home/brand/LessMark";

export const SEA_FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-sea-teal focus-visible:ring-offset-2 focus-visible:ring-offset-sea-foam";

/** The LESS. mark (three petals from one source point) in the landing page's sea colours. */
export function SeaLogo({ className = "size-7", onDark = false }: { className?: string; onDark?: boolean }) {
  return <LessMark className={className} onDark={onDark} />;
}

const LINKS = [
  { href: "#product", label: "Product" },
  { href: "#lenses", label: "Stakeholders" },
  { href: "#architecture", label: "Architecture" },
  { href: "#pricing", label: "Pricing" },
];

/** Floating glass pill. Server-rendered, no scroll listeners. */
export function SeaNav() {
  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4">
      <nav
        aria-label="Main"
        className="sea-in mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full border border-white/70 bg-white/65 pr-2 pl-4 shadow-[0_8px_30px_-12px_rgb(30_25_20/0.25)] backdrop-blur-xl"
      >
        <Link href="/" className={`flex items-center gap-2 rounded-full ${SEA_FOCUS}`}>
          <SeaLogo />
          <span className="text-[17px] font-semibold tracking-tight text-sea-ink">
            LESS<span className="text-sea-coral">.</span>
          </span>
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={`rounded-full px-3.5 py-2 text-sm text-sea-muted transition-colors duration-300 hover:bg-sea-mist hover:text-sea-ink ${SEA_FOCUS}`}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          <Link href="/demo" className={`hidden rounded-full px-4 py-2 text-sm font-medium text-sea-ink transition-colors hover:bg-sea-mist sm:block ${SEA_FOCUS}`}>
            Live demo
          </Link>
          <Link
            href="/app"
            className={`rounded-full bg-sea-ink px-4 py-2.5 text-sm font-medium text-white transition-[transform,background-color] duration-300 hover:-translate-y-px hover:bg-sea-deep ${SEA_FOCUS}`}
          >
            Get started
          </Link>
        </div>
      </nav>
    </header>
  );
}
