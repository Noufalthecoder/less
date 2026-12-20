import { cn } from "@/lib/utils";
import type { RequirementStatus, Severity } from "@/lib/sim/types";

const pill = "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4";

const SEVERITY: Record<Severity, { label: string; cls: string; dot: string }> = {
  3: { label: "High", cls: "bg-lx-rose text-[#A3241B]", dot: "bg-[#D7261E]" },
  2: { label: "Medium", cls: "bg-lx-butter/60 text-[#7A4A06]", dot: "bg-[#D99A1E]" },
  1: { label: "Low", cls: "bg-stone-100 text-stone-600", dot: "bg-stone-400" },
};

/** Furrow AI severity 1–3. */
export function SeverityPill({ severity, className }: { severity: Severity; className?: string }) {
  const s = SEVERITY[severity];
  return (
    <span className={cn(pill, s.cls, className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

const STATUS: Record<RequirementStatus, { label: string; cls: string }> = {
  addressed: { label: "Addressed", cls: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200/70" },
  partial: { label: "Partial", cls: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/70" },
  gap: { label: "Gap", cls: "bg-lx-rose text-[#A3241B] ring-1 ring-inset ring-[#B6E2EA]/50" },
};

/** Requirement coverage status (addressed / partial / gap). */
export function StatusPill({ status, className }: { status: RequirementStatus; className?: string }) {
  const s = STATUS[status];
  return <span className={cn(pill, s.cls, className)}>{s.label}</span>;
}

/** Neutral pill for counts, versions, tags ("v2", "Locked", "12 pages"). tone="accent" for one highlight. */
export function Pill({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "accent" | "success" | "ink"; className?: string }) {
  const tones = {
    neutral: "bg-lx-canvas text-lx-muted ring-1 ring-inset ring-lx-line",
    accent: "bg-lx-peach text-lx-accent-ink",
    success: "bg-emerald-50 text-emerald-800",
    ink: "bg-lx-ink text-white",
  } as const;
  return <span className={cn(pill, tones[tone], className)}>{children}</span>;
}
