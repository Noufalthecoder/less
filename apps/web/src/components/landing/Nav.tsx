"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { LessLogo } from "@/components/home/brand/LessMark";
import { cn } from "@/lib/utils";

import { FOCUS, useGoTo } from "./parts";

const LINKS = [
  { label: "Product", href: "#product" },
  { label: "How it works", href: "#how" },
  { label: "Furrow", href: "#furrow" },
  { label: "Architecture", href: "#architecture" },
] as const;

export function Nav() {
  const go = useGoTo();
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState<string | null>(null);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" },
    );
    LINKS.forEach((l) => {
      const el = document.getElementById(l.href.slice(1));
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const link = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    go(e, href);
    setOpen(false);
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500",
        scrolled || open ? "border-b border-lp-line bg-lp-canvas/90 backdrop-blur-md" : "border-b border-lp-line/60 bg-transparent",
      )}
    >
      <nav aria-label="Primary" className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-6 md:px-10">
        <Link href="/" aria-label="LESS. home" className={cn("rounded text-[1.15rem] text-lp-ink", FOCUS)}>
          <LessLogo />
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={(e) => link(e, l.href)}
                aria-current={active === l.href.slice(1) ? "true" : undefined}
                className={cn(
                  "relative rounded-full px-3.5 py-2 text-[0.9rem] transition-colors",
                  active === l.href.slice(1) ? "text-lp-ink" : "text-lp-muted hover:text-lp-ink",
                  FOCUS,
                )}
              >
                {l.label}
                {active === l.href.slice(1) && (
                  <span aria-hidden className="absolute bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-lp-accent" />
                )}
              </a>
            </li>
          ))}
          <li>
            <Link href="/pricing" className={cn("rounded-full px-3.5 py-2 text-[0.9rem] text-lp-muted transition-colors hover:text-lp-ink", FOCUS)}>
              Pricing
            </Link>
          </li>
        </ul>

        <div className="flex items-center gap-2">
          <a
            href="#access"
            onClick={(e) => link(e, "#access")}
            className={cn(
              "hidden rounded-full bg-lp-ink px-5 py-2.5 text-[0.9rem] font-medium text-lp-canvas transition-colors hover:bg-lp-accent-ink sm:block",
              FOCUS,
            )}
          >
            Request access <span aria-hidden>→</span>
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="lp-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={cn("grid size-10 place-items-center rounded-full border border-lp-line text-lp-ink lg:hidden", FOCUS)}
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="lp-mobile-menu" className="border-t border-lp-line bg-lp-canvas px-6 pt-2 pb-6 lg:hidden">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={(e) => link(e, l.href)} className={cn("block border-b border-lp-line py-4 text-xl tracking-tight text-lp-ink", FOCUS)}>
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <Link href="/pricing" className={cn("block border-b border-lp-line py-4 text-xl tracking-tight text-lp-ink", FOCUS)}>
                Pricing
              </Link>
            </li>
          </ul>
          <a
            href="#access"
            onClick={(e) => link(e, "#access")}
            className={cn("mt-5 block rounded-full bg-lp-ink py-3 text-center text-sm font-medium text-lp-canvas", FOCUS)}
          >
            Request access
          </a>
        </div>
      )}
    </header>
  );
}
