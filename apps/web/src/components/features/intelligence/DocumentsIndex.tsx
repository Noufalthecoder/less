"use client";

import { ArrowRight, CloudUpload, FileText, Loader2, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import { Pill } from "@/components/sim/ui/Pills";
import { PageHeader } from "@/components/sim/ui/PageHeader";
import { SimButton } from "@/components/sim/ui/Button";
import { RoleChip } from "@/components/sim/ui/RoleChip";
import { Table, TBody, TD, TH, THead, TR } from "@/components/sim/ui/Table";
import { DATES, fmtDate } from "@/lib/sim/constants";
import { STAKEHOLDERS } from "@/lib/sim/seed";
import type { StakeholderRoleId } from "@/lib/sim/types";
import { type DocumentListItem, useDocuments, useSimHydrated, useSimStore } from "@/lib/sim/store";
import { cn } from "@/lib/utils";
import { ZH_FINDINGS } from "@/lib/sim/zenohosp/analysis";
import { ZH_DOC_ID, ZH_ROLES, ZH_ROUTES, isZenoHospFile } from "@/lib/sim/zenohosp/constants";

import { FurrowAgentRun } from "../furrow/FurrowAgentRun";

import { FRICTION_FINDINGS, SAMPLE_DOC_ID } from "./data";
import { FOCUS_RING } from "./DocHeader";
import { formatBytes } from "./format";
import { IngestionPanel } from "./IngestionPanel";
import { ACCEPT, uploadStatusLabel, usePollUploads, useUploadFile } from "./useIngest";

const ORIGIN_LABEL: Record<string, string> = { upload: "Upload", paperflite: "Paperflite", google_drive: "Google Drive", salesforce: "Salesforce" };

export function DocumentsIndex() {
  const hydrated = useSimHydrated();
  const docs = useDocuments();
  const router = useRouter();
  const removeUpload = useSimStore((s) => s.removeUpload);
  const { upload, busy, error } = useUploadFile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  // ZenoHosp sample: simulated Furrow AI agent run (no API upload). Bumped per upload so a re-upload re-runs.
  const [zhRun, setZhRun] = useState(0);
  const [zhRunning, setZhRunning] = useState(false);
  const zhMarkUploaded = useSimStore((s) => s.zhMarkUploaded);
  const zhMarkAnalysed = useSimStore((s) => s.zhMarkAnalysed);
  const onZhDone = useCallback(() => {
    zhMarkAnalysed();
    setZhRunning(false);
    router.push(ZH_ROUTES.furrow);
  }, [zhMarkAnalysed, router]);
  const locked = busy || zhRunning;

  const visibleDocs = hydrated ? docs : docs.filter((d) => d.isSeed);
  const links = usePollUploads(visibleDocs.filter((d) => !d.isSeed).map((d) => d.id));
  const last = lastId ? visibleDocs.find((d) => d.id === lastId) : undefined;

  const take = async (files: FileList | null | undefined) => {
    const f = files?.[0];
    if (!f) return;
    if (isZenoHospFile(f.name)) {
      zhMarkUploaded();
      setLastId(null);
      setZhRunning(true);
      setZhRun((n) => n + 1);
      return;
    }
    const meta = await upload(f);
    if (meta) setLastId(meta.id);
  };

  const highCount = FRICTION_FINDINGS.filter((f) => f.severity === 3).length;
  const zhHigh = ZH_FINDINGS.filter((f) => f.severity === 3).length;

  return (
    <div>
      <PageHeader
        eyebrow="Content"
        title="Documents"
        description="Source documents LESS. has read. Each one keeps its pages, sections and exact figures, so everything generated from it can cite where it came from."
        actions={
          <SimButton variant="primary" onClick={() => fileRef.current?.click()} disabled={locked}>
            {locked ? <Loader2 className="animate-spin" aria-hidden /> : <CloudUpload aria-hidden />} Upload document
          </SimButton>
        }
      />
      <input
        ref={fileRef}
        id="intel-doc-file"
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Document file"
        onChange={(e) => {
          void take(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!locked) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!locked) void take(e.dataTransfer?.files);
        }}
        data-testid="intel-dropzone"
        className={cn(
          "flex flex-col items-start gap-3 rounded-xl border border-dashed px-4 py-4 transition-colors sm:flex-row sm:items-center",
          dragging ? "border-lx-accent bg-lx-cream/60" : "border-[#C3C8D9] bg-white/60",
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-lx-cream text-lx-accent-ink" aria-hidden>
          {locked ? <Loader2 className="size-4 animate-spin" /> : <CloudUpload className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium text-lx-ink">{zhRunning ? "Furrow AI is reading the brochure…" : busy ? "Uploading…" : dragging ? "Drop to upload" : "Drag a PDF, DOCX, PPTX, TXT or Markdown file here"}</p>
          <p className="text-[12px] text-lx-muted">Text, tables and page numbers are extracted with source references. Files stay in this demo workspace.</p>
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={locked}
          className={cn("text-[13px] font-medium text-lx-accent-ink underline-offset-2 hover:underline disabled:opacity-50", FOCUS_RING, "rounded")}
        >
          Choose file
        </button>
      </div>
      {error && (
        <p className="mt-2 text-[13px] text-[#B0241C]" role="alert">
          {error}
        </p>
      )}

      {zhRun > 0 && <FurrowAgentRun key={zhRun} onDone={onZhDone} />}

      {last && !last.isSeed && (
        <div className="relative mt-4">
          <button
            type="button"
            onClick={() => setLastId(null)}
            aria-label="Hide ingestion progress"
            className={cn("absolute top-3 right-3 z-10 grid size-7 place-items-center rounded-md text-lx-muted hover:bg-lx-canvas hover:text-lx-ink", FOCUS_RING)}
          >
            <X className="size-4" aria-hidden />
          </button>
          <IngestionPanel doc={last} link={links[last.id]} />
        </div>
      )}

      {/* Table */}
      {/* w-0 min-w-full: the wide table scrolls inside its card instead of widening the page */}
      <div className="relative mt-6 w-0 min-w-full overflow-hidden rounded-xl border border-lx-line bg-white">
        <Table className="min-w-[860px]">
          <THead>
            <TR>
              <TH>Document</TH>
              <TH>Status</TH>
              <TH align="right">Pages</TH>
              <TH>Stakeholders</TH>
              <TH>Friction</TH>
              <TH>Last updated</TH>
              <TH>
                <span className="sr-only">Actions</span>
              </TH>
            </TR>
          </THead>
          <TBody>
            {visibleDocs.map((d) => (
              <Row
                key={d.id}
                doc={d}
                statusLabel={d.isSeed ? null : d.origin !== "upload" ? "Simulated import" : uploadStatusLabel(links[d.id])}
                pages={d.isSeed ? d.pageCount : (links[d.id]?.pageCount ?? null)}
                highCount={d.id === ZH_DOC_ID ? zhHigh : highCount}
                running={d.id === ZH_DOC_ID && zhRunning}
                onOpen={() => router.push(`/app/documents/${encodeURIComponent(d.id)}`)}
                onRemove={() => removeUpload(d.id)}
              />
            ))}
          </TBody>
        </Table>
      </div>
      <p className="mt-3 text-[12px] text-lx-muted">
        Furrow AI analysis runs on the two sample documents in this demo (the SRM Hospitals proposal and zenohosp-brochure.pdf). Uploaded files show the real extraction status from the ingestion service.
      </p>
    </div>
  );
}

function Row({
  doc,
  statusLabel,
  pages,
  highCount,
  running,
  onOpen,
  onRemove,
}: {
  doc: DocumentListItem;
  statusLabel: string | null;
  pages: number | null;
  highCount: number;
  running?: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const href = `/app/documents/${encodeURIComponent(doc.id)}`;
  if (doc.id === ZH_DOC_ID) return <ZhRow doc={doc} running={!!running} highCount={highCount} onOpen={onOpen} />;
  return (
    <TR interactive onClick={onOpen}>
      <TD className="max-w-[320px]">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-lx-line bg-lx-canvas text-lx-muted" aria-hidden>
            <FileText className="size-4" />
          </span>
          <div className="min-w-0">
            <Link
              href={href}
              onClick={(e) => e.stopPropagation()}
              className={cn("block truncate text-[13.5px] font-medium text-lx-ink hover:underline", FOCUS_RING, "rounded-sm")}
            >
              {doc.isSeed ? "SRM Hospitals proposal" : doc.title}
            </Link>
            <p className="truncate text-[12px] text-lx-muted">
              {doc.filename} · {formatBytes(doc.sizeBytes)} · {ORIGIN_LABEL[doc.origin] ?? doc.origin}
            </p>
          </div>
        </div>
      </TD>
      <TD>
        {doc.isSeed ? (
          <Pill tone="success">Analysed</Pill>
        ) : statusLabel === "Processing" || statusLabel === "Queued" || statusLabel === "Uploading" ? (
          <Pill>
            <Loader2 className="size-3 animate-spin" aria-hidden /> {statusLabel}
          </Pill>
        ) : statusLabel === "Failed" ? (
          <Pill tone="accent">Failed</Pill>
        ) : statusLabel === "Extracted" ? (
          <Pill tone="success">Extracted</Pill>
        ) : (
          <Pill>{statusLabel}</Pill>
        )}
      </TD>
      <TD align="right" numeric>
        {pages ?? <span className="text-lx-muted">—</span>}
      </TD>
      <TD>
        {doc.isSeed ? (
          <span className="flex flex-wrap gap-1">
            {STAKEHOLDERS.slice(0, 3).map((s) => (
              <RoleChip key={s.role} role={s.role} size="xs" />
            ))}
            <span className="self-center text-[11.5px] text-lx-muted">+{STAKEHOLDERS.length - 3}</span>
          </span>
        ) : (
          <span className="text-[12px] text-lx-muted">Not analysed</span>
        )}
      </TD>
      <TD>
        {doc.isSeed ? (
          <span className="text-[13px] whitespace-nowrap tabular-nums">
            {FRICTION_FINDINGS.length} findings <span className="text-lx-muted">· {highCount} high</span>
          </span>
        ) : (
          <span className="text-[12px] text-lx-muted">—</span>
        )}
      </TD>
      <TD className="text-[12.5px] whitespace-nowrap text-lx-muted">{fmtDate(doc.isSeed ? DATES.addendumAdded : doc.uploadedAt)}</TD>
      <TD align="right">
        {doc.isSeed ? (
          <Link
            href={`/app/documents/${SAMPLE_DOC_ID}/furrow`}
            onClick={(e) => e.stopPropagation()}
            className={cn("inline-flex items-center gap-1 rounded text-[12.5px] font-medium whitespace-nowrap text-lx-accent-ink hover:underline", FOCUS_RING)}
          >
            Furrow AI analysis <ArrowRight className="size-3" aria-hidden />
          </Link>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`Remove ${doc.title}`}
            className={cn("grid size-7 place-items-center rounded-md text-lx-muted hover:bg-lx-canvas hover:text-lx-ink", FOCUS_RING)}
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        )}
      </TD>
    </TR>
  );
}

/** The ZenoHosp sample row: processing while Furrow AI runs, then analysed with its findings. */
function ZhRow({ doc, running, highCount, onOpen }: { doc: DocumentListItem; running: boolean; highCount: number; onOpen: () => void }) {
  const analysed = doc.status === "analysed" && !running;
  return (
    <TR interactive onClick={onOpen}>
      <TD className="max-w-[320px]">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-lx-line bg-lx-canvas text-lx-muted" aria-hidden>
            <FileText className="size-4" />
          </span>
          <div className="min-w-0">
            <Link
              href={`/app/documents/${ZH_DOC_ID}`}
              onClick={(e) => e.stopPropagation()}
              className={cn("block truncate text-[13.5px] font-medium text-lx-ink hover:underline", FOCUS_RING, "rounded-sm")}
            >
              {doc.title}
            </Link>
            <p className="truncate text-[12px] text-lx-muted">
              {doc.filename} · {formatBytes(doc.sizeBytes)} · Upload
            </p>
          </div>
        </div>
      </TD>
      <TD>
        {analysed ? (
          <Pill tone="success">Analysed</Pill>
        ) : (
          <Pill className="whitespace-nowrap">
            <Loader2 className="size-3 animate-spin" aria-hidden /> {running ? "Furrow AI running" : "Processing"}
          </Pill>
        )}
      </TD>
      <TD align="right" numeric>
        {doc.pageCount}
      </TD>
      <TD>
        {analysed ? (
          <span className="flex flex-wrap gap-1">
            {ZH_ROLES.map((r) => (
              <RoleChip key={r.id} role={r.id as StakeholderRoleId} label={r.id === "pm" ? "PM" : r.label} size="xs" />
            ))}
          </span>
        ) : (
          <span className="text-[12px] text-lx-muted">Detecting…</span>
        )}
      </TD>
      <TD>
        {analysed ? (
          <span className="text-[13px] whitespace-nowrap tabular-nums">
            {ZH_FINDINGS.length} findings <span className="text-lx-muted">· {highCount} high</span>
          </span>
        ) : (
          <span className="text-[12px] text-lx-muted">—</span>
        )}
      </TD>
      <TD className="text-[12.5px] whitespace-nowrap text-lx-muted">{fmtDate(doc.uploadedAt)}</TD>
      <TD align="right">
        {analysed && (
          <Link
            href={ZH_ROUTES.furrow}
            onClick={(e) => e.stopPropagation()}
            className={cn("inline-flex items-center gap-1 rounded text-[12.5px] font-medium whitespace-nowrap text-lx-accent-ink hover:underline", FOCUS_RING)}
          >
            Furrow AI analysis <ArrowRight className="size-3" aria-hidden />
          </Link>
        )}
      </TD>
    </TR>
  );
}
