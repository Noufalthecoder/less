import { cn } from "@/lib/utils";

/**
 * Headline revealed word by word via CSS (staggered animation-delay).
 * Reduced-motion users see it immediately (see .lx-word in globals.css).
 * Words in `accent` are tinted.
 */
export function HeroHeadline({
  text,
  accent = [],
  className,
  step = 70,
  id,
}: {
  id?: string;
  text: string;
  accent?: string[];
  className?: string;
  step?: number;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <h1 id={id} className={cn("text-balance", className)}>
      {words.map((w, i) => (
        <span key={`${w}-${i}`}>
          <span
            className={cn("lx-word", accent.includes(w.replace(/[.,]/g, "")) && "text-lx")}
            style={{ animationDelay: `${i * step}ms` }}
          >
            {w}
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}
