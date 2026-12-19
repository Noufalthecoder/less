"use client";

import { cn } from "@/lib/utils";

import { LessLogo } from "./brand/LessMark";
import { NAV_LINKS, scrollToHash } from "./brand/nav";
import { useReduceMotion } from "./motion";

const ring =
  "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 focus-visible:ring-offset-lx-canvas";

const PLATFORM = NAV_LINKS.filter((l) => l.label !== "Use Cases");
const COMPANY = [
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "#" },
  { label: "Contact", href: "#" },
  { label: "Privacy", href: "#" },
  { label: "Terms", href: "#" },
];

function FooterLink({ href, children, onNav }: { href: string; children: string; onNav?: (e: React.MouseEvent<HTMLAnchorElement>) => void }) {
  return (
    <a href={href} onClick={onNav} className={cn("group inline-flex items-center gap-2 text-[0.95rem] text-lx-ink/80 transition-colors hover:text-lx-accent-ink", ring)}>
      <span aria-hidden className="h-px w-0 bg-lx-accent transition-all duration-300 group-hover:w-3" />
      {children}
    </a>
  );
}

export function Footer() {
  const reduce = useReduceMotion();
  return (
    <footer className="relative overflow-hidden border-t border-lx-line bg-lx-canvas">
      <div className="mx-auto max-w-[1320px] px-6 pt-20 md:px-10 md:pt-24">
        <div className="grid gap-14 md:grid-cols-12">
          <div className="md:col-span-6">
            <LessLogo className="text-[1.35rem]" />
            <p className="mt-6 text-[1.35rem] leading-snug font-medium tracking-[-0.03em] text-lx-ink md:text-[1.7rem]">
              Less content to navigate.
              <br />
              <span className="text-lx-muted">More clarity to decide.</span>
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-10 md:col-span-5 md:col-start-8">
            <div>
              <p className="font-mono text-[11px] tracking-[0.18em] text-lx-muted uppercase">Platform</p>
              <ul className="mt-5 space-y-3">
                {PLATFORM.map((l) => (
                  <li key={l.label}>
                    <FooterLink href={l.href} onNav={(e) => scrollToHash(l.href, reduce) && e.preventDefault()}>
                      {l.label}
                    </FooterLink>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono text-[11px] tracking-[0.18em] text-lx-muted uppercase">Company</p>
              <ul className="mt-5 space-y-3">
                {COMPANY.map((l) => (
                  <li key={l.label}>
                    <FooterLink href={l.href}>{l.label}</FooterLink>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        <div className="mt-20 flex flex-col gap-3 border-t border-lx-line py-6 font-mono text-[11px] tracking-[0.16em] text-lx-muted uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 LESS.</span>
          <span className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-lx-accent" /> One source. Every audience.
          </span>
        </div>
      </div>

      {/* oversized wordmark, cropped by the page edge */}
      <div aria-hidden className="pointer-events-none mx-auto max-w-[1320px] overflow-hidden px-6 select-none md:px-10">
        <p className="-mb-[0.1em] bg-gradient-to-b from-lx-coral/60 via-lx-cream to-lx-canvas bg-clip-text pt-6 text-[32vw] leading-[0.78] font-semibold tracking-[-0.075em] text-transparent xl:text-[29rem]">
          LESS.
        </p>
      </div>
    </footer>
  );
}
