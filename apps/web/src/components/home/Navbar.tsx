"use client";

import { Menu, X } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { LessLogo } from "./brand/LessMark";
import { NAV_LINKS, scrollToHash } from "./brand/nav";
import { EASE, useReduceMotion } from "./motion";

const ring =
  "outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 focus-visible:ring-offset-white";

/** Tracks which in-page section is under the reading line. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    els.forEach((el) => io.observe(el));
    // Clear in the hero and the closing CTA.
    const ioClear = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setActive(null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ["top", "start"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) ioClear.observe(el);
    });
    return () => {
      io.disconnect();
      ioClear.disconnect();
    };
  }, [ids]);
  return active;
}

const SECTION_IDS = NAV_LINKS.map((l) => l.href.slice(1));

export function Navbar() {
  const reduce = useReduceMotion();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const active = useActiveSection(SECTION_IDS);
  const { scrollY } = useScroll();
  const sheetRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 24));

  const go = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (scrollToHash(href, reduce)) e.preventDefault();
      setOpen(false);
    },
    [reduce],
  );

  // Mobile sheet: Esc closes, Tab stays inside (sheet + toggle), focus first link on open.
  useEffect(() => {
    if (!open) return;
    const first = sheetRef.current?.querySelector<HTMLElement>("a,button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const items = [
        toggleRef.current,
        ...Array.from(sheetRef.current.querySelectorAll<HTMLElement>("a,button")),
      ].filter((x): x is HTMLElement => !!x);
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : i === items.length - 1 ? 0 : i + 1;
      e.preventDefault();
      items[next]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const indicator = hovered ?? (active ? `#${active}` : null);

  return (
    <motion.header
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4"
      initial={reduce ? false : { y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
    >
      <nav
        aria-label="Primary"
        className={cn(
          "relative mx-auto flex items-center justify-between rounded-full border bg-white/70 backdrop-blur-xl backdrop-saturate-150 transition-[max-width,padding,box-shadow,background-color,border-color] duration-500 ease-out",
          scrolled
            ? "max-w-[1080px] border-lx-line/90 bg-white/80 py-1.5 pr-1.5 pl-5 shadow-[0_12px_40px_-18px_rgba(120,56,20,0.35)]"
            : "max-w-[1240px] border-lx-line/60 py-2 pr-2 pl-5 shadow-[0_8px_30px_-20px_rgba(120,56,20,0.25)]",
        )}
      >
        <Link href="#top" onClick={(e) => go(e, "#top")} aria-label="LESS. — back to top" className={cn("rounded-full text-[1.15rem]", ring)}>
          <LessLogo />
        </Link>

        <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-0.5 lg:flex" onMouseLeave={() => setHovered(null)}>
          {NAV_LINKS.map((l) => {
            const isActive = active === l.href.slice(1);
            return (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={(e) => go(e, l.href)}
                  onMouseEnter={() => setHovered(l.href)}
                  onFocus={() => setHovered(l.href)}
                  onBlur={() => setHovered(null)}
                  aria-current={isActive ? "true" : undefined}
                  className={cn(
                    "relative block rounded-full px-3.5 py-2 text-[0.9rem] transition-colors duration-300",
                    isActive ? "text-lx-ink" : "text-lx-muted hover:text-lx-ink",
                    ring,
                  )}
                >
                  {indicator === l.href && (
                    <motion.span
                      layoutId="nav-pill"
                      aria-hidden
                      className="absolute inset-0 -z-10 rounded-full bg-lx-cream"
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                  {l.label}
                  {isActive && <span aria-hidden className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-lx-accent" />}
                </a>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-1.5">
          <Link
            href="/pricing"
            className={cn("hidden rounded-full px-4 py-2 text-[0.9rem] text-lx-ink transition-colors hover:text-lx-accent-ink sm:block", ring)}
          >
            Pricing
          </Link>
          <Link
            href="/documents"
            className={cn("hidden rounded-full px-4 py-2 text-[0.9rem] text-lx-ink transition-colors hover:text-lx-accent-ink sm:block", ring)}
          >
            Sign In
          </Link>
          <Link
            href="/documents"
            className={cn(
              "hidden rounded-full bg-lx-accent px-5 py-2.5 text-[0.9rem] font-medium text-white shadow-[0_8px_20px_-8px_rgba(235,80,39,0.7)] transition-[background-color,transform] duration-300 hover:-translate-y-px hover:bg-[#D4401A] sm:block",
              ring,
            )}
          >
            Start Creating
          </Link>
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={cn("grid size-10 place-items-center rounded-full bg-lx-cream text-lx-ink lg:hidden", ring)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={open ? "x" : "m"}
                initial={{ rotate: -45, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 45, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {open ? <X className="size-[18px]" aria-hidden /> : <Menu className="size-[18px]" aria-hidden />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              aria-hidden
              className="fixed inset-0 -z-10 bg-lx-ink/10 backdrop-blur-[2px] lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.div
              ref={sheetRef}
              id="mobile-menu"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="mx-auto mt-2 max-w-[1240px] overflow-hidden rounded-[1.75rem] border border-lx-line/80 bg-white/95 p-3 shadow-[0_30px_60px_-30px_rgba(120,56,20,0.45)] backdrop-blur-xl lg:hidden"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <ul className="flex flex-col">
                {NAV_LINKS.map((l, i) => (
                  <motion.li
                    key={l.href}
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: EASE, delay: 0.04 * i + 0.05 }}
                  >
                    <a
                      href={l.href}
                      onClick={(e) => go(e, l.href)}
                      className={cn(
                        "flex items-baseline justify-between rounded-2xl px-4 py-3.5 text-[1.6rem] font-medium tracking-[-0.04em] text-lx-ink hover:bg-lx-cream/60",
                        ring,
                      )}
                    >
                      {l.label}
                      <span className="font-mono text-[11px] tracking-[0.18em] text-lx-coral">0{i + 1}</span>
                    </a>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-lx-line pt-3">
                <Link href="/pricing" className={cn("rounded-full px-4 py-3 text-center text-[0.95rem] text-lx-ink hover:bg-lx-cream/60", ring)}>
                  Pricing
                </Link>
                <Link href="/documents" className={cn("rounded-full px-4 py-3 text-center text-[0.95rem] text-lx-ink hover:bg-lx-cream/60", ring)}>
                  Sign In
                </Link>
                <Link
                  href="/documents"
                  className={cn("rounded-full bg-lx-accent px-4 py-3 text-center text-[0.95rem] font-medium text-white", ring)}
                >
                  Start Creating
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
