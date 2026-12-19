import type { SourceSection } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

/** Warm ramp from canvas to rose-red; 0 is "no friction found". */
function heat(score: number, max: number): string {
  if (score <= 0) return "#F7F1E3";
  const t = Math.min(1, score / Math.max(1, max));
  const ramp = ["#FFE9C2", "#FFD3AE", "#F9AE8C", "#EE8070", "#D7261E"];
  return ramp[Math.min(ramp.length - 1, Math.floor(t * (ramp.length - 1) + 0.0001))]!;
}

/**
 * Section-level friction strip: one cell per source section, coloured by the summed
 * severity of findings in it. Click a cell to jump to that section.
 */
export function FrictionHeat({
  sections,
  scores,
  onPick,
  activeSectionId,
}: {
  sections: SourceSection[];
  scores: Map<string, number>;
  onPick?: (sectionId: string) => void;
  activeSectionId?: string | null;
}) {
  const max = Math.max(...sections.map((s) => scores.get(s.id) ?? 0), 1);
  return (
    <div>
      <ol className="grid grid-cols-12 gap-[3px]" aria-label="Friction score by section">
        {sections.map((s) => {
          const score = scores.get(s.id) ?? 0;
          return (
            <li key={s.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onPick?.(s.id)}
                aria-label={`Section ${s.number}, ${s.title}: friction score ${score}`}
                title={`${s.number}. ${s.title} — score ${score}`}
                className={cn(
                  "group flex h-9 w-full flex-col justify-end rounded-[4px] px-1 pb-0.5 text-left transition-transform hover:-translate-y-px",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/60",
                  activeSectionId === s.id && "ring-2 ring-lx-ink/70",
                )}
                style={{ backgroundColor: heat(score, max) }}
              >
                <span className={cn("text-[9.5px] leading-none tabular-nums", score / max > 0.6 ? "text-white" : "text-lx-ink/60")}>{s.number}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-lx-muted">
        <span>§1 Executive summary</span>
        <span className="inline-flex items-center gap-1.5">
          Low
          <span aria-hidden className="flex gap-px">
            {["#F7F1E3", "#FFE9C2", "#FFD3AE", "#F9AE8C", "#EE8070", "#D7261E"].map((c) => (
              <span key={c} className="h-2 w-3 first:rounded-l-sm last:rounded-r-sm" style={{ backgroundColor: c }} />
            ))}
          </span>
          High
        </span>
        <span>§12 Next steps</span>
      </div>
    </div>
  );
}
