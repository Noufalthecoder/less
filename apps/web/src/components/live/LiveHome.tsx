"use client";

import { AlertTriangle, CheckCircle2, FileUp, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { EmptyState, PageHeader, Pill, Section, SimButton } from "@/components/sim/ui";
import { API_URL } from "@/lib/api";
import { errorText, live, type LiveDocument } from "@/lib/live/api";
import { cn } from "@/lib/utils";
import { usePoll } from "./usePoll";

const ACCEPT = ".pdf,.docx,.txt,.md";
const busy = (d: LiveDocument) => d.status === "uploaded" || d.status === "processing";

export function DocStatus({ status }: { status: string }) {
  if (status === "ready") return <Pill tone="success">Ready</Pill>;
  if (status === "failed") return <Pill className="bg-lx-rose text-[#A3241B]">Failed</Pill>;
  return (
    <Pill tone="accent">
      <Loader2 className="size-3 animate-spin" /> {status === "uploaded" ? "Queued" : "Extracting"}
    </Pill>
  );
}

export function ApiHealth() {
  const { data, error, reload } = usePoll(() => live.health(), [], { intervalMs: 15000, keepPolling: () => true });
  const ok = data && data.status === "ok" && data.db;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs",
        ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900",
      )}
    >
      {ok ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
      {error ? (
        <span>
          API not reachable at <code>{API_URL}</code>. Start it with <code>uv run uvicorn less_api.main:app --port 8000</code> in{" "}
          <code>apps/api</code>.
        </span>
      ) : !data ? (
        <span>Checking the API…</span>
      ) : (
        <span>
          API connected · database {data.db ? "up" : "down"} · model runtime {data.ollama ? "up" : "not reachable"}
        </span>
      )}
      <button type="button" onClick={reload} className="ml-auto inline-flex items-center gap-1 underline-offset-2 hover:underline">
        <RefreshCw className="size-3" /> Recheck
      </button>
    </div>
  );
}

export function LiveHome() {
  const docs = usePoll(() => live.documents(), [], { keepPolling: (d) => d.some(busy) });
  const [uploading, setUploading] = React.useState<string | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(file.name);
    try {
      await live.upload(file);
      docs.reload();
    } catch (e) {
      setUploadError(errorText(e));
    } finally {
      setUploading(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const list = [...(docs.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live workspace"
        title="Your documents"
        description="Upload a real document. LESS. extracts it, analyses it for every stakeholder, finds reading friction, then generates brochures you can edit, publish and share. Readers get grounded chat and a voice agent."
      />
      <ApiHealth />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void upload(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragOver ? "border-lx-accent bg-lx-peach/40" : "border-lx-line bg-white",
        )}
      >
        <FileUp className="size-7 text-lx-muted" />
        <div className="text-sm text-lx-ink">Drop a PDF, DOCX, TXT or Markdown file here</div>
        <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => void upload(e.target.files)} />
        <SimButton variant="primary" onClick={() => inputRef.current?.click()} disabled={!!uploading}>
          {uploading ? (
            <>
              <Loader2 className="animate-spin" /> Uploading {uploading}
            </>
          ) : (
            "Choose file"
          )}
        </SimButton>
        {uploadError && <p className="text-sm text-[#A3241B]">{uploadError}</p>}
      </div>

      <Section title="Documents" description="Extraction and analysis run in the background; this list refreshes on its own." flush>
        {docs.error && !docs.data ? (
          <p className="px-5 py-4 text-sm text-[#A3241B]">{docs.error}</p>
        ) : docs.loading ? (
          <p className="px-5 py-4 text-sm text-lx-muted">Loading…</p>
        ) : list.length === 0 ? (
          <EmptyState title="No documents yet" description="Upload one above to start the pipeline." />
        ) : (
          <ul className="divide-y divide-lx-line">
            {list.map((d) => (
              <li key={d.id}>
                <Link href={`/app/live/${d.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-lx-canvas">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-lx-ink">{d.filename}</div>
                    <div className="text-xs text-lx-muted">
                      {d.page_count ? `${d.page_count} pages · ` : ""}
                      {new Date(d.created_at).toLocaleString()}
                      {d.error ? ` · ${d.error}` : ""}
                    </div>
                  </div>
                  <DocStatus status={d.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
