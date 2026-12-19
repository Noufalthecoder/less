"use client";

import { FileQuestion } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { DemoDataBadge } from "@/components/sim/ui/DemoDataBadge";
import { EmptyState } from "@/components/sim/ui/EmptyState";
import { SimButton } from "@/components/sim/ui/Button";
import { AUTHOR, BROCHURE_ID, fmtDate } from "@/lib/sim/constants";
import { useSimHydrated, useSimStore } from "@/lib/sim/store";
import type { UploadedDocumentMeta } from "@/lib/sim/types";

import { FRICTION_FINDINGS, GAPS, SAMPLE_DOC_ID, SOURCE_DOCUMENT, isSampleDoc } from "./data";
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
          title="Northwind proposal"
          generateHref={studioHref()}
          counts={{ intelligence: GAPS.length, friction: FRICTION_FINDINGS.length }}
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
