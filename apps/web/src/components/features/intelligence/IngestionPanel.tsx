"use client";

import { ArrowRight, FileText } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import { SAMPLE_DOC_ID } from "./data";
import { BTN_SECONDARY, FOCUS_RING } from "./DocHeader";
import { formatBytes } from "./format";
import { IngestionStages } from "./IngestionStages";
import { pipelineState } from "./useIngest";
import type { UploadLink } from "./uploadLinks";

/** Honest ingestion status for a newly uploaded file: real API status, or "stored locally". */
export function IngestionPanel({
  doc,
  link,
  showOpen = true,
}: {
  doc: { id: string; title: string; filename: string; sizeBytes: number };
  link: UploadLink | undefined;
  showOpen?: boolean;
}) {
  const state = pipelineState(link);
  const headline =
    !link
      ? "Uploading…"
      : state === "extracted" || state === "complete"
        ? `Extracted${link.pageCount ? ` · ${link.pageCount} page${link.pageCount === 1 ? "" : "s"}` : ""}`
        : state === "processing"
          ? "Processing on the ingestion service"
          : state === "received"
            ? "Received — waiting to be processed"
            : state === "failed"
              ? "The ingestion service could not process this file"
              : "Stored in this browser only";

  const body =
    state === "local"
      ? "The ingestion service isn't reachable from this demo, so only the file name and size were saved. Nothing has been extracted or analysed."
      : state === "failed"
        ? (link?.error ?? "Try a different file, or check the API logs.")
        : state === "extracted" || state === "complete"
          ? "Text and page references were extracted by the ingestion service. Entity extraction, embedding, stakeholder mapping and Furrow AI analysis run on the sample proposal in this demo — they are not simulated for your file."
          : "Status below is reported by the service and updates automatically. Stages are not shown individually because the service reports one overall status.";

  return (
    <section aria-label={`Ingestion status for ${doc.title}`} className="rounded-xl border border-lx-line bg-white p-4 sm:p-5" aria-live="polite">
      <div className="flex items-start gap-3 pr-8">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-lx-line bg-lx-canvas text-lx-muted" aria-hidden>
          <FileText className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium text-lx-ink">{doc.filename}</p>
          <p className="text-[12px] text-lx-muted">
            {formatBytes(doc.sizeBytes)} · {headline}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <IngestionStages state={state} />
        <div className="flex flex-col justify-between gap-4 rounded-lg bg-lx-canvas/70 p-3.5">
          <p className="text-[12.5px] leading-relaxed text-lx-ink/80">{body}</p>
          <div className="flex flex-wrap gap-2">
            {showOpen && (
              <Link href={`/app/documents/${encodeURIComponent(doc.id)}`} className={cn(BTN_SECONDARY, "h-8 text-[12.5px]")}>
                Open document
              </Link>
            )}
            <Link
              href={`/app/documents/${SAMPLE_DOC_ID}/intelligence`}
              className={cn("inline-flex h-8 items-center gap-1 rounded px-1 text-[12.5px] font-medium text-lx-accent-ink hover:underline", FOCUS_RING)}
            >
              See full analysis on the sample <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
