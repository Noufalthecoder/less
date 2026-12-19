import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 focus-visible:ring-offset-lx-canvas";

const lightFocusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-lx-accent";

/**
 * Primary pill with a sliding arrow. Reused by Hero and FinalCta.
 * `accent`: orange-red fill on light pages. `light`: white fill with ink text, for use on the orange-red panel.
 */
export function PrimaryCta({
  href,
  children,
  className,
  variant = "accent",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  variant?: "accent" | "light";
}) {
  const light = variant === "light";
  return (
    <Link
      href={href}
      className={cn(
        "group relative inline-flex items-center gap-3 overflow-hidden rounded-full py-2 pr-2 pl-6 text-base font-semibold transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-0.5",
        light
          ? "bg-white text-lx-ink shadow-[0_18px_40px_-16px_rgba(90,24,6,0.55)] hover:bg-lx-canvas hover:shadow-[0_22px_46px_-16px_rgba(90,24,6,0.6)]"
          : "bg-lx-accent text-white shadow-[0_14px_34px_-12px_rgba(235,80,39,0.6)] hover:bg-[#D4401A] hover:shadow-[0_18px_40px_-12px_rgba(235,80,39,0.7)]",
        light ? lightFocusRing : focusRing,
        className,
      )}
    >
      <span>{children}</span>
      <span className={cn("grid size-9 place-items-center overflow-hidden rounded-full", light ? "bg-lx-accent text-white" : "bg-white/15")}>
        <ArrowRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

/** Quiet text CTA with an underline that draws on hover. */
export function GhostCta({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-[0.95rem] font-medium text-lx-ink",
        focusRing,
        className,
      )}
    >
      <span className="relative">
        {children}
        <span
          aria-hidden
          className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-30 bg-lx-accent transition-transform duration-500 group-hover:scale-x-100"
        />
      </span>
      <ArrowUpRight aria-hidden className="size-4 text-lx-accent transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}
