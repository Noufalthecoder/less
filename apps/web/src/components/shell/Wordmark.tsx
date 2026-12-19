import Link from "next/link";
import { cn } from "@/lib/utils";

/** The "LESS." wordmark. The period carries the accent colour. */
export function Wordmark({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      aria-label="LESS. home"
      className={cn(
        "rounded-sm text-lg font-bold tracking-tight text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx focus-visible:ring-offset-2",
        className,
      )}
    >
      LESS<span className="text-lx">.</span>
    </Link>
  );
}
