import { Check, CircleAlert, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/** Blueprint §4.2 ingestion pipeline, as shown to the author. */
export const INGESTION_STAGES = [
  { id: "extract", label: "Extract text & tables", detail: "Headings, paragraphs, tables and metadata" },
  { id: "pages", label: "Preserve page refs", detail: "Page numbers, section names, offsets" },
  { id: "entities", label: "Identify entities & claims", detail: "Amounts, dates, metrics, commitments" },
  { id: "chunk", label: "Chunk & embed", detail: "Semantic sections, searchable index" },
  { id: "structure", label: "Build structure", detail: "Outline + provenance for citations" },
] as const;

export type StageState = "done" | "active" | "waiting" | "failed" | "skipped";

/**
 * Overall pipeline state:
 * - complete: every stage finished (sample proposal)
 * - extracted: the ingestion service extracted text and page references; later stages did not run in this demo
 * - received: file accepted, processing not started yet
 * - processing: server is working; it does not report per-stage progress, so no stage is faked as done
 * - failed: server reported failure
 * - local: no analysis service reachable; only metadata stored in this browser
 */
export type PipelineState = "complete" | "extracted" | "received" | "processing" | "failed" | "local";

function stageStates(state: PipelineState): StageState[] {
  const n = INGESTION_STAGES.length;
  switch (state) {
    case "complete":
      return Array(n).fill("done");
    case "extracted":
      return ["done", "done", "skipped", "skipped", "skipped"];
    case "received":
      return Array(n).fill("waiting");
    case "processing":
      return Array(n).fill("active");
    case "failed":
      return Array(n).fill("failed");
    case "local":
      return Array(n).fill("skipped");
  }
}

export function IngestionStages({ state, compact = false }: { state: PipelineState; compact?: boolean }) {
  const states = stageStates(state);
  return (
    <ol className={cn("relative", compact ? "space-y-2" : "space-y-3")} aria-label="Ingestion pipeline">
      {INGESTION_STAGES.map((s, i) => {
        const st = states[i]!;
        return (
          <li key={s.id} className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn(
                "mt-px flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]",
                st === "done" && "border-[#BFE0C8] bg-[#EAF4EC] text-[#1F6B3A]",
                st === "active" && "border-lx-coral bg-lx-peach text-lx-accent-ink",
                st === "waiting" && "border-lx-line bg-white text-lx-muted",
                st === "skipped" && "border-dashed border-lx-line bg-white text-lx-muted",
                st === "failed" && "border-[#F3B7AE] bg-lx-rose text-[#B0241C]",
              )}
            >
              {st === "done" ? (
                <Check className="size-3" />
              ) : st === "active" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : st === "failed" ? (
                <CircleAlert className="size-3" />
              ) : (
                <span className="tabular-nums">{i + 1}</span>
              )}
            </span>
            <div className="min-w-0">
              <p className={cn("text-[13px] leading-tight", st === "skipped" || st === "waiting" ? "text-lx-muted" : "text-lx-ink")}>
                {s.label}
                <span className="sr-only">
                  {" "}
                  — {st === "done" ? "complete" : st === "active" ? "in progress" : st === "failed" ? "failed" : st === "skipped" ? "not run" : "waiting"}
                </span>
              </p>
              {!compact && <p className="mt-0.5 text-[11.5px] text-lx-muted">{st === "skipped" ? "Not run for uploads in this demo" : s.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
