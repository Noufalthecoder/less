"use client";

import { FileUp, Loader2, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { Document, DocumentStatus } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const ACCEPT = ".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";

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

export function DocumentsHome() {
  const router = useRouter();
  const [docs, setDocs] = React.useState<Document[] | null>(null);
  const [listError, setListError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState<string | null>(null);
  const [genError, setGenError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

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

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const doc = await api.uploadDocument(file);
      setDocs((d) => [doc, ...(d ?? []).filter((x) => x.id !== doc.id)]);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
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
    <main className="mx-auto max-w-4xl px-4 py-12 md:py-16">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-2xl font-semibold tracking-tight">LESS.</p>
          <h1 className="mt-1 text-sm text-muted-foreground">
            Turn business documents into interactive, evidence-linked brochures.
          </h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/demo">View demo brochure</Link>
        </Button>
      </header>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Upload a document</CardTitle>
          <CardDescription>PDF, DOCX or PPTX. We extract text, tables and page numbers so every answer can cite its source.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={upload} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label htmlFor="doc-file" className="sr-only">
              Document file
            </label>
            <Input
              ref={fileRef}
              id="doc-file"
              type="file"
              accept={ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="h-10 py-2"
            />
            <Button type="submit" disabled={!file || uploading} className="h-10 shrink-0">
              {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <FileUp aria-hidden />}
              Upload
            </Button>
          </form>
          {uploadError && (
            <p className="mt-2 text-sm text-destructive" role="alert">
              {uploadError}
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="docs-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="docs-heading" className="text-base font-semibold">
            Documents
          </h2>
          <Button variant="ghost" size="sm" onClick={() => void load()} aria-label="Refresh documents">
            <RefreshCw aria-hidden />
          </Button>
        </div>
        {listError && (
          <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
            Couldn&apos;t reach the API ({listError}). Is it running at <code>{process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"}</code>?
          </p>
        )}
        {genError && (
          <p className="mb-3 text-sm text-destructive" role="alert">
            {genError}
          </p>
        )}
        {docs === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : docs.length === 0 ? (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No documents yet. Upload one to get started.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(d.created_at)}
                    {d.page_count != null && ` · ${d.page_count} pages`}
                  </p>
                </div>
                <StatusBadge status={d.status} />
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
