"use client";

import { ArrowRight, FolderOpen, RefreshCw, ScanSearch, Sparkles } from "lucide-react";
import { useMemo } from "react";
import Link from "next/link";

import { SimButton } from "@/components/sim/ui/Button";
import { EmptyState } from "@/components/sim/ui/EmptyState";
import { useSimStore, useZenoHosp } from "@/lib/sim/store";
import { NW_UPDATE, NW_UPDATE_CHUNK_IDS, NW_UPDATE_CHUNKS, NW_UPDATE_SECTIONS, withNwUpdate } from "@/lib/sim/seed/update";
import { NW_FOLDER_ID } from "@/lib/sim/updates";
import { ZH_DOC_ID, ZH_ROUTES } from "@/lib/sim/zenohosp/constants";
import { withUpdate, ZH_UPDATE, ZH_UPDATE_CHUNK_IDS, ZH_UPDATE_CHUNKS, ZH_UPDATE_SECTIONS } from "@/lib/sim/zenohosp/updates";
import { ZH_CHUNKS, ZH_CHUNKS_BY_ID, ZH_SOURCE_DOCUMENT } from "@/lib/sim/zenohosp/source";
import { cn } from "@/lib/utils";

import { useOpenGenerate } from "../generate/GenerateDialog";
import { FurrowAnalysis } from "../furrow/FurrowAnalysis";
import { datasetFor } from "../furrow/model";
import { CHUNKS_BY_ID, DOC_LABEL, isSampleDoc, SAMPLE_DOC_ID, SOURCE_CHUNKS, SOURCE_DOCUMENT } from "./data";
import { BTN_PRIMARY } from "./DocHeader";
import { type DocSource, DocumentOverview } from "./DocumentOverview";
import { studioHref, useUploadedDoc } from "./DocShell";
import { IngestionPanel } from "./IngestionPanel";
import { usePollUploads } from "./useIngest";

const ZH_SOURCE: DocSource = { doc: ZH_SOURCE_DOCUMENT, chunks: ZH_CHUNKS, byId: ZH_CHUNKS_BY_ID, label: "ZenoHosp · Product brochure" };

/** /app/documents/[docId] */
export function OverviewPage({ docId }: { docId: string }) {
  if (isSampleDoc(docId)) return <NwOverview />;
  if (docId === ZH_DOC_ID) return <ZhOverview />;
  return <UploadedOverview docId={docId} />;
}

/** /app/documents/[docId]/furrow */
export function FurrowPage({ docId }: { docId: string }) {
  const dataset = datasetFor(docId);
  if (dataset) return <FurrowAnalysis dataset={dataset} />;
  return <NotAnalysed docId={docId} />;
}

/** ZenoHosp overview; after "Create new version" it shows the update merged in, with New markers. */
function ZhOverview() {
  const { update } = useZenoHosp();
  const fetched = !!update;
  const source = useMemo<DocSource>(() => {
    if (!fetched) return ZH_SOURCE;
    const merged = withUpdate(ZH_SOURCE_DOCUMENT, ZH_CHUNKS);
    return {
      doc: merged.doc,
      chunks: merged.chunks,
      byId: ZH_CHUNKS_BY_ID,
      label: ZH_SOURCE.label,
      marks: ZH_UPDATE_SECTIONS,
      newChunkIds: ZH_UPDATE_CHUNK_IDS,
    };
  }, [fetched]);
  const pending = fetched && !update?.appliedAt;
  return (
    <DocumentOverview
      source={{ ...source, banner: fetched ? <UpdateBanner applied={!pending} /> : undefined }}
      generate={<ZhGenerateCta v2={pending} />}
    />
  );
}

/** SRM Hospitals overview; after "Create new version" it shows the fetched data merged in, with New markers. */
function NwOverview() {
  const update = useSimStore((s) => s.nwUpdate);
  const fetched = !!update;
  const applied = !!update?.appliedAt;
  const source = useMemo<DocSource | undefined>(() => {
    if (!fetched) return undefined;
    const merged = withNwUpdate(SOURCE_DOCUMENT, SOURCE_CHUNKS);
    return {
      doc: merged.doc,
      chunks: merged.chunks,
      byId: { ...CHUNKS_BY_ID, ...Object.fromEntries(NW_UPDATE_CHUNKS.map((c) => [c.id, c])) },
      label: DOC_LABEL,
      marks: NW_UPDATE_SECTIONS,
      newChunkIds: NW_UPDATE_CHUNK_IDS,
    };
  }, [fetched]);
  if (!source) return <DocumentOverview studioHref={studioHref()} />;
  return <DocumentOverview studioHref={studioHref()} source={{ ...source, banner: <NwUpdateBanner applied={applied} /> }} />;
}

function NwUpdateBanner({ applied }: { applied: boolean }) {
  const sections = Object.keys(NW_UPDATE_SECTIONS).length;
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#F6CDB8] bg-gradient-to-r from-[#FFF4EC] to-white p-4 sm:flex-row sm:items-center" data-testid="update-banner">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-lx-accent-ink shadow-[0_0_0_1px_#F6CDB8]">
        <RefreshCw className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-lx-ink">
          {NW_UPDATE.label} {applied ? "· applied as a new version" : "· fetched"}
        </p>
        <p className="mt-0.5 text-[12.5px] leading-snug text-lx-muted">
          {NW_UPDATE_CHUNKS.length} new passages in {sections} sections, marked <span className="font-semibold text-lx-accent-ink">New</span> in the outline.{" "}
          {applied ? "The proposal now has a new draft version with a “What’s new” page." : "Review them, then generate the new version. The live version stays as it is."}
        </p>
      </div>
      {applied ? (
        <Link href={`/app/brochures/folder/${NW_FOLDER_ID}`} className={cn(BTN_PRIMARY, "shrink-0 justify-center")}>
          <FolderOpen className="size-4" aria-hidden /> Open folder
        </Link>
      ) : (
        <Link href={`/app/brochures/updates?folder=${NW_FOLDER_ID}&step=generate`} className={cn(BTN_PRIMARY, "shrink-0 justify-center")} data-testid="generate-next-version">
          <Sparkles className="size-4" aria-hidden /> Generate new version
        </Link>
      )}
    </div>
  );
}

function UpdateBanner({ applied }: { applied: boolean }) {
  const open = useOpenGenerate();
  const sections = Object.keys(ZH_UPDATE_SECTIONS).length;
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#CED2E0] bg-gradient-to-r from-[#F3F4F8] to-white p-4 sm:flex-row sm:items-center" data-testid="update-banner">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-lx-accent-ink shadow-[0_0_0_1px_#CED2E0]">
        <RefreshCw className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-lx-ink">
          {ZH_UPDATE.label} {applied ? "· applied as v2" : "· fetched"}
        </p>
        <p className="mt-0.5 text-[12.5px] leading-snug text-lx-muted">
          {ZH_UPDATE_CHUNKS.length} new passages in {sections} sections, marked <span className="font-semibold text-lx-accent-ink">New</span> in the outline.{" "}
          {applied ? "Each brochure now has a v2 with a “What’s new” page." : "Review them, then generate v2. v1 stays as it is."}
        </p>
      </div>
      {applied ? (
        <Link href={ZH_ROUTES.folder} className={cn(BTN_PRIMARY, "shrink-0 justify-center")}>
          <FolderOpen className="size-4" aria-hidden /> Open folder
        </Link>
      ) : (
        <button type="button" onClick={() => open?.()} className={cn(BTN_PRIMARY, "shrink-0 justify-center")}>
          <Sparkles className="size-4" aria-hidden /> Generate v2
        </button>
      )}
    </div>
  );
}

function ZhGenerateCta({ v2 = false }: { v2?: boolean }) {
  const open = useOpenGenerate();
  return (
    <button type="button" onClick={() => open?.()} className={cn(BTN_PRIMARY, "mt-4 w-full justify-center")}>
      {v2 ? "Generate v2" : "Generate brochure"} <ArrowRight className="size-4" aria-hidden />
    </button>
  );
}

function UploadedOverview({ docId }: { docId: string }) {
  const { doc } = useUploadedDoc(docId);
  const links = usePollUploads(doc ? [doc.id] : []);
  if (!doc) return null;
  return <IngestionPanel doc={doc} link={links[doc.id]} showOpen={false} />;
}

function NotAnalysed({ docId }: { docId: string }) {
  const { doc } = useUploadedDoc(docId);
  if (!doc) return null;
  return (
    <div className="rounded-xl border border-lx-line bg-white">
      <EmptyState
        icon={<ScanSearch />}
        title="Furrow AI analysis runs on the sample documents in this demo"
        description="We don't simulate analysis of your file. Open the SRM Hospitals proposal, or upload zenohosp-brochure.pdf, to see what Furrow AI finds."
        action={
          <SimButton asChild variant="primary" size="sm">
            <Link href={`/app/documents/${SAMPLE_DOC_ID}/furrow`}>Open the sample analysis</Link>
          </SimButton>
        }
      />
    </div>
  );
}
