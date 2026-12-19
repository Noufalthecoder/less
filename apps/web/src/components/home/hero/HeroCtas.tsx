import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-lx-violet focus-visible:ring-offset-2 focus-visible:ring-offset-lx-canvas";

/** Primary violet pill with a sliding arrow. Reused by Hero, FinalCta and Navbar. */
export function PrimaryCta({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-lx-violet py-2 pr-2 pl-6 text-[0.95rem] font-medium text-white shadow-[0_14px_34px_-12px_rgba(124,58,237,0.65)] transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-0.5 hover:bg-[#6D28D9] hover:shadow-[0_18px_40px_-12px_rgba(124,58,237,0.75)]",
        focusRing,
        className,
      )}
    >
      <span>{children}</span>
      <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-white/15">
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
          className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-30 bg-lx-violet transition-transform duration-500 group-hover:scale-x-100"
        />
      </span>
      <ArrowUpRight aria-hidden className="size-4 text-lx-violet transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}
