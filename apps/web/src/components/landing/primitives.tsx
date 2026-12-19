import * as React from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-4 sm:px-6", className)} {...props} />;
}

/** Small mono label above a section headline, e.g. "02 / Evidence". */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-xs font-medium uppercase tracking-[0.14em] text-lx", className)}>{children}</p>
  );
}

/** A full-width landing section with an eyebrow, headline and lede. */
export function Section({
  id,
  eyebrow,
  title,
  lede,
  children,
  className,
  tone = "plain",
}: {
  id?: string;
  eyebrow: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  tone?: "plain" | "paper";
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("scroll-mt-16 border-t border-border py-20 md:py-28", tone === "paper" && "bg-paper", className)}
    >
      <Container>
        <Reveal className="max-w-3xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 id={headingId} className="mt-3 text-3xl font-semibold tracking-tight text-ink text-balance sm:text-4xl md:text-5xl">
            {title}
          </h2>
          {lede && <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{lede}</p>}
        </Reveal>
        {children && <div className="mt-12 md:mt-16">{children}</div>}
      </Container>
    </section>
  );
}

/** "IN / PDF · DOCX · PPTX" style chip. */
export function StatChip({ k, v, className }: { k: string; v: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-md border border-border bg-white px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground",
        className,
      )}
    >
      <span className="text-lx">{k}</span>
      <span aria-hidden>/</span>
      <span className="text-ink">{v}</span>
    </span>
  );
}

/** Browser-ish frame used around every HTML product mock. */
export function MockFrame({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-white shadow-[0_1px_2px_rgb(11_13_18/0.04),0_12px_32px_-12px_rgb(11_13_18/0.18)]",
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-3 py-2" aria-hidden>
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">{label}</span>
      </div>
      {children}
      <figcaption className="sr-only">{label} (illustrative product mock with sample data)</figcaption>
    </figure>
  );
}
