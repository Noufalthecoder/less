"use client";

import { ArrowRight, FileText, Loader2, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Document, DocumentStatus } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { UploadDropzone } from "./UploadDropzone";

const STATUS: Record<DocumentStatus, { label: string; variant: BadgeProps["variant"] }> = {
  uploaded: { label: "Uploaded", variant: "secondary" },
  processing: { label: "Processing", variant: "info" },
  ready: { label: "Ready", variant: "success" },
  failed: { label: "Failed", variant: "destructive" },
};

export function StatusBadge({ status }: { status: DocumentStatus }) {
  const s = STATUS[status] ?? STATUS.uploaded;
  return (
    <Badge variant={s.variant}>
      {status === "processing" && <Loader2 className="animate-spin" aria-hidden />}
      {s.label}
    </Badge>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-white px-6 py-12 text-center">
      <FileText className="size-6 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-ink">No documents yet</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Upload one above — or see what a finished brochure feels like first.
      </p>
      <Button asChild variant="outline" size="sm">
        <Link href="/demo">
          Open the demo brochure <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}

export function DocumentsHome() {
  const router = useRouter();
  const [docs, setDocs] = React.useState<Document[] | null>(null);
  const [listError, setListError] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState<string | null>(null);
  const [genError, setGenError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const list = await api.listDocuments();
      setDocs(list.sort((a, b) => b.created_at.localeCompare(a.created_at)));
      setListError(null);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Could not load documents");
      setDocs((d) => d ?? []);
    }
  }, []);

  React.useEffect(() => {
    // Initial fetch from an external system; setState happens asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Poll while anything is still being processed.
  const busy = docs?.some((d) => d.status === "uploaded" || d.status === "processing") ?? false;
  React.useEffect(() => {
    if (!busy) return;
    const id = window.setInterval(load, 4000);
    return () => window.clearInterval(id);
  }, [busy, load]);

  const upload = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const doc = await api.uploadDocument(file);
      setDocs((d) => [doc, ...(d ?? []).filter((x) => x.id !== doc.id)]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const generate = async (doc: Document) => {
    setGenerating(doc.id);
    setGenError(null);
    try {
      const { brochure_id } = await api.generateBrochure(doc.id);
      router.push(`/studio/${encodeURIComponent(brochure_id)}`);
    } catch (err) {
      setGenError(err instanceof Error ? `${doc.filename}: ${err.message}` : "Generation failed");
      setGenerating(null);
    }
  };

  return (
    <main id="main" className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 md:py-14">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-lx">Workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Documents</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a source document, then generate an interactive, evidence-linked brochure from it.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/demo">View demo brochure</Link>
        </Button>
      </header>

      <section aria-label="Upload a document" className="mb-10">
        <UploadDropzone onFile={(f) => void upload(f)} uploading={uploading} error={uploadError} />
      </section>

      <section aria-labelledby="docs-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="docs-heading" className="text-base font-semibold text-ink">
            Your documents
            {docs && docs.length > 0 ? (
              <span className="ml-2 font-mono text-xs text-muted-foreground">{docs.length}</span>
            ) : null}
          </h2>
          <Button variant="ghost" size="sm" onClick={() => void load()} aria-label="Refresh documents">
            <RefreshCw aria-hidden />
          </Button>
        </div>
        {listError && (
          <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
            Couldn&apos;t reach the API ({listError}). Is it running at{" "}
            <code>{process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"}</code>?
          </p>
        )}
        {genError && (
          <p className="mb-3 text-sm text-destructive" role="alert">
            {genError}
          </p>
        )}
        {docs === null ? (
          <p className="text-sm text-muted-foreground" aria-busy="true">
            Loading…
          </p>
        ) : docs.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-border bg-muted/50 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">Pages</th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">Uploaded</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {docs.map((d) => (
                  <tr key={d.id}>
                    <th scope="row" className="max-w-[18rem] px-4 py-3 font-medium text-ink">
                      <span className="flex items-center gap-2">
                        <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="truncate">{d.filename}</span>
                      </span>
                    </th>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="hidden px-4 py-3 font-mono text-xs text-muted-foreground sm:table-cell">
                      {d.page_count ?? "—"}
                    </td>
                    <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{formatDate(d.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={d.status !== "ready" || generating !== null}
                        onClick={() => void generate(d)}
                        aria-label={`Generate brochure from ${d.filename}`}
                      >
                        {generating === d.id ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                        Generate brochure
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
