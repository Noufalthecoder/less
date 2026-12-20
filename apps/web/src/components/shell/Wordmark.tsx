import Link from "next/link";

import { LessLogo } from "@/components/home/brand/LessMark";
import { cn } from "@/lib/utils";

/** The LESS. logo (flame mark + wordmark) as a home link. */
export function Wordmark({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      aria-label="LESS. home"
      className={cn(
        "rounded-sm text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx focus-visible:ring-offset-2",
        className,
      )}
    >
      <LessLogo className="font-bold" />
    </Link>
  );
}
