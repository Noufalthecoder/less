"use client";

import { ScanSearch } from "lucide-react";
import Link from "next/link";

import { SimButton } from "@/components/sim/ui/Button";
import { DemoDataBadge } from "@/components/sim/ui/DemoDataBadge";
import { EmptyState } from "@/components/sim/ui/EmptyState";

import { isSampleDoc, SAMPLE_DOC_ID } from "./data";
import { DocumentOverview } from "./DocumentOverview";
import { studioHref, useUploadedDoc } from "./DocShell";
import { FrictionView } from "./FrictionView";
import { IngestionPanel } from "./IngestionPanel";
import { IntelligenceView } from "./IntelligenceView";
import { usePollUploads } from "./useIngest";

/** /app/documents/[docId] */
export function OverviewPage({ docId }: { docId: string }) {
  if (isSampleDoc(docId)) return <DocumentOverview studioHref={studioHref()} />;
  return <UploadedOverview docId={docId} />;
}

/** /app/documents/[docId]/intelligence */
export function IntelligencePage({ docId }: { docId: string }) {
  if (isSampleDoc(docId)) return <IntelligenceView docId={docId} badge={<DemoDataBadge label="Sample analysis" />} />;
  return <NotAnalysed docId={docId} what="Stakeholder requirement mapping" />;
}

/** /app/documents/[docId]/friction */
export function FrictionPage({ docId }: { docId: string }) {
  if (isSampleDoc(docId)) return <FrictionView docId={docId} studioHref={(id) => studioHref(id)} />;
  return <NotAnalysed docId={docId} what="Furrow friction analysis" />;
}

function UploadedOverview({ docId }: { docId: string }) {
  const { doc } = useUploadedDoc(docId);
  const links = usePollUploads(doc ? [doc.id] : []);
  if (!doc) return null;
  return <IngestionPanel doc={doc} link={links[doc.id]} showOpen={false} />;
}

function NotAnalysed({ docId, what }: { docId: string; what: string }) {
  const { doc } = useUploadedDoc(docId);
  if (!doc) return null;
  return (
    <div className="rounded-xl border border-lx-line bg-white">
      <EmptyState
        icon={<ScanSearch />}
        title={`${what} runs on the sample proposal in this demo`}
        description="We don't simulate analysis of your file. Open the Northwind proposal to see what LESS. produces from a real 12-page proposal."
        action={
          <SimButton asChild variant="primary" size="sm">
            <Link href={`/app/documents/${SAMPLE_DOC_ID}/${what.startsWith("Furrow") ? "friction" : "intelligence"}`}>Open the sample analysis</Link>
          </SimButton>
        }
      />
    </div>
  );
}
