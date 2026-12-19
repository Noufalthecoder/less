"use client";

import { ArrowRight, ScanSearch } from "lucide-react";
import Link from "next/link";

import { SimButton } from "@/components/sim/ui/Button";
import { EmptyState } from "@/components/sim/ui/EmptyState";
import { ZH_DOC_ID } from "@/lib/sim/zenohosp/constants";
import { ZH_CHUNKS, ZH_CHUNKS_BY_ID, ZH_SOURCE_DOCUMENT } from "@/lib/sim/zenohosp/source";
import { cn } from "@/lib/utils";

import { useOpenGenerate } from "../generate/GenerateDialog";
import { FurrowAnalysis } from "../furrow/FurrowAnalysis";
import { datasetFor } from "../furrow/model";
import { isSampleDoc, SAMPLE_DOC_ID } from "./data";
import { BTN_PRIMARY } from "./DocHeader";
import { type DocSource, DocumentOverview } from "./DocumentOverview";
import { studioHref, useUploadedDoc } from "./DocShell";
import { IngestionPanel } from "./IngestionPanel";
import { usePollUploads } from "./useIngest";

const ZH_SOURCE: DocSource = { doc: ZH_SOURCE_DOCUMENT, chunks: ZH_CHUNKS, byId: ZH_CHUNKS_BY_ID, label: "ZenoHosp · Product brochure" };

/** /app/documents/[docId] */
export function OverviewPage({ docId }: { docId: string }) {
  if (isSampleDoc(docId)) return <DocumentOverview studioHref={studioHref()} />;
  if (docId === ZH_DOC_ID) return <DocumentOverview source={ZH_SOURCE} generate={<ZhGenerateCta />} />;
  return <UploadedOverview docId={docId} />;
}

/** /app/documents/[docId]/furrow */
export function FurrowPage({ docId }: { docId: string }) {
  const dataset = datasetFor(docId);
  if (dataset) return <FurrowAnalysis dataset={dataset} />;
  return <NotAnalysed docId={docId} />;
}

function ZhGenerateCta() {
  const open = useOpenGenerate();
  return (
    <button type="button" onClick={() => open?.()} className={cn(BTN_PRIMARY, "mt-4 w-full justify-center")}>
      Generate brochure <ArrowRight className="size-4" aria-hidden />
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
        title="Furrow analysis runs on the sample documents in this demo"
        description="We don't simulate analysis of your file. Open the Northwind proposal, or upload zenohosp-brochure.pdf, to see what Furrow finds."
        action={
          <SimButton asChild variant="primary" size="sm">
            <Link href={`/app/documents/${SAMPLE_DOC_ID}/furrow`}>Open the sample analysis</Link>
          </SimButton>
        }
      />
    </div>
  );
}
