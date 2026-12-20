"use client";

import { FileQuestion, ScanSearch, UploadCloud } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { DemoDataBadge } from "@/components/sim/ui/DemoDataBadge";
import { EmptyState } from "@/components/sim/ui/EmptyState";
import { SimButton } from "@/components/sim/ui/Button";
import { AUTHOR, BROCHURE_ID, fmtDate } from "@/lib/sim/constants";
import { useSimHydrated, useSimStore } from "@/lib/sim/store";
import type { UploadedDocumentMeta } from "@/lib/sim/types";
import { ZH_AUTHOR, ZH_DOC_ID, ZH_FILENAME } from "@/lib/sim/zenohosp/constants";
import { ZH_FINDINGS } from "@/lib/sim/zenohosp/analysis";
import { ZH_SOURCE_DOCUMENT } from "@/lib/sim/zenohosp/source";

import { GenerateButton, GenerateProvider } from "../generate/GenerateDialog";

import { FRICTION_FINDINGS, SAMPLE_DOC_ID, SOURCE_DOCUMENT, isSampleDoc } from "./data";
import { DocHeader } from "./DocHeader";
import { formatBytes } from "./format";

export const studioHref = (findingId?: string) =>
  `/app/brochures/${encodeURIComponent(BROCHURE_ID)}/studio${findingId ? `?finding=${encodeURIComponent(findingId)}` : ""}`;

/** Uploaded (non-seed) document by id, or undefined. `ready` is false until the store has rehydrated. */
export function useUploadedDoc(docId: string): { ready: boolean; doc: UploadedDocumentMeta | undefined } {
  const ready = useSimHydrated();
  const doc = useSimStore((s) => s.uploads.find((u) => u.id === docId));
  return { ready, doc };
}

/** Header + tabs for every /app/documents/[docId] page. */
export function DocShell({ docId, children }: { docId: string; children: ReactNode }) {
  const { ready, doc } = useUploadedDoc(docId);

  if (isSampleDoc(docId)) {
    const d = SOURCE_DOCUMENT;
    return (
      <>
        <DocHeader
          docId={docId}
          title="SRM Hospitals proposal"
          generateHref={studioHref()}
          counts={{ furrow: FRICTION_FINDINGS.length }}
          meta={
            <>
              <span className="truncate">{d.filename}</span>
              <span aria-hidden>·</span>
              <span>{d.pageCount} pages</span>
              <span aria-hidden>·</span>
              <span>
                Uploaded {fmtDate(d.uploadedAt)} by {AUTHOR.name}
              </span>
              <DemoDataBadge label="Sample document" />
            </>
          }
        />
        {children}
      </>
    );
  }

  if (docId === ZH_DOC_ID) return <ZenoHospShell>{children}</ZenoHospShell>;

  if (!ready) return <div className="h-40" aria-busy="true" />;

  if (!doc) {
    return (
      <EmptyState
        icon={<FileQuestion />}
        title="Document not found"
        description="It may have been removed, or it was uploaded in another browser. Uploaded files are kept only in this browser during the demo."
        action={
          <SimButton asChild variant="outline" size="sm">
            <Link href={`/app/documents/${SAMPLE_DOC_ID}`}>Open the sample proposal</Link>
          </SimButton>
        }
      />
    );
  }

  return (
    <>
      <DocHeader
        docId={docId}
        title={doc.title}
        meta={
          <>
            <span className="truncate">{doc.filename}</span>
            <span aria-hidden>·</span>
            <span>{formatBytes(doc.sizeBytes)}</span>
            <span aria-hidden>·</span>
            <span>Uploaded {fmtDate(doc.uploadedAt)}</span>
          </>
        }
      />
      {children}
    </>
  );
}

/** ZenoHosp brochure: available once zenohosp-brochure.pdf has been uploaded and Furrow AI has run. */
function ZenoHospShell({ children }: { children: ReactNode }) {
  const ready = useSimHydrated();
  const { uploadedAt, analysedAt } = useSimStore((s) => s.zenohosp);
  const d = ZH_SOURCE_DOCUMENT;

  if (!ready) return <div className="h-40" aria-busy="true" />;

  if (!analysedAt) {
    return (
      <div className="rounded-xl border border-lx-line bg-white">
        <EmptyState
          icon={uploadedAt ? <ScanSearch /> : <UploadCloud />}
          title={uploadedAt ? "Furrow AI didn't finish on this file" : `Upload ${ZH_FILENAME} to run Furrow AI`}
          description={
            uploadedAt
              ? "The analysis was interrupted. Upload the file again and Furrow AI will re-run in a few seconds."
              : "Drop the ZenoHosp product brochure on the Documents page. Furrow AI reads all 17 pages, checks claims, terms and consistency, and opens the analysis here."
          }
          action={
            <SimButton asChild variant="primary" size="sm">
              <Link href="/app/documents">Go to Documents</Link>
            </SimButton>
          }
        />
      </div>
    );
  }

  return (
    <GenerateProvider>
      <DocHeader
        docId={ZH_DOC_ID}
        title="ZenoHosp brochure"
        generate={<GenerateButton />}
        counts={{ furrow: ZH_FINDINGS.length }}
        meta={
          <>
            <span className="truncate">{d.filename}</span>
            <span aria-hidden>·</span>
            <span>{d.pageCount} pages</span>
            <span aria-hidden>·</span>
            <span>
              Uploaded {fmtDate(uploadedAt ?? analysedAt)} by {ZH_AUTHOR.name}
            </span>
            <DemoDataBadge label="Sample document" />
          </>
        }
      />
      {children}
    </GenerateProvider>
  );
}
