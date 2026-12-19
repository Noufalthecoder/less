"use client";

import { Check, Link2, Loader2 } from "lucide-react";
import * as React from "react";
import { Dialog, Pill, SimButton } from "@/components/sim/ui";
import { useSimStore } from "@/lib/sim/store";
import type { ConnectorInfo } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

const kb = (b: number) => (b >= 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.round(b / 1000)} KB`);
const mime = (f: string) =>
  f.endsWith(".pdf") ? "application/pdf" : f.endsWith(".pptx") ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Mount only while open (state resets on unmount). Simulated connect → pick → import flow for a content connector. Clearly labelled as simulated. */
export function ConnectDialog({ connector, open, onOpenChange }: { connector: ConnectorInfo; open: boolean; onOpenChange: (o: boolean) => void }) {
  const connected = useSimStore((s) => s.connections[connector.id]?.status === "connected");
  const { connect, disconnect, addUpload, setUploadStatus } = useSimStore.getState();
  const [connecting, setConnecting] = React.useState(false);
  const [picked, setPicked] = React.useState<string[]>([]);
  const [imported, setImported] = React.useState<number | null>(null);

  const doConnect = () => {
    setConnecting(true);
    window.setTimeout(() => {
      connect(connector.id);
      setConnecting(false);
    }, 900);
  };

  const doImport = () => {
    const items = connector.sampleItems.filter((i) => picked.includes(i.id));
    items.forEach((i) => {
      const meta = addUpload({ filename: i.filename, title: i.title, mimeType: mime(i.filename), sizeBytes: i.sizeBytes, origin: connector.id });
      window.setTimeout(() => setUploadStatus(meta.id, "analysed"), 2400);
    });
    setImported(items.length);
    setPicked([]);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`${connected ? "" : "Connect "}${connector.name}`}
      description={connector.description}
      footer={
        !connected ? (
          <>
            <SimButton onClick={() => onOpenChange(false)}>Cancel</SimButton>
            <SimButton variant="primary" onClick={doConnect} disabled={connecting}>
              {connecting ? <Loader2 className="animate-spin" aria-hidden /> : <Link2 aria-hidden />}
              {connecting ? "Connecting…" : `Connect ${connector.name}`}
            </SimButton>
          </>
        ) : (
          <>
            <SimButton variant="ghost" className="mr-auto text-lx-muted" onClick={() => disconnect(connector.id)}>
              Disconnect
            </SimButton>
            <SimButton onClick={() => onOpenChange(false)}>{imported !== null ? "Done" : "Cancel"}</SimButton>
            <SimButton variant="primary" disabled={!picked.length} onClick={doImport}>
              Import {picked.length ? picked.length : ""} {picked.length === 1 ? "file" : "files"}
            </SimButton>
          </>
        )
      }
    >
      <div className="mb-4 flex items-start gap-2 rounded-lg border border-dashed border-lx-line bg-lx-canvas px-3 py-2.5 text-[12.5px] leading-relaxed text-lx-muted">
        <Pill className="mt-px">Simulated connection</Pill>
        <span>No account is linked and nothing leaves this browser. The files below are fictional examples of what an import would look like.</span>
      </div>

      {!connected ? (
        <ul className="space-y-2 text-[13px] text-lx-ink">
          <li className="flex gap-2"><Check className="mt-0.5 size-4 text-lx-muted" aria-hidden />Read-only access to the folders or records you choose</li>
          <li className="flex gap-2"><Check className="mt-0.5 size-4 text-lx-muted" aria-hidden />LESS. keeps a link to the original, so updates can be re-imported</li>
          <li className="flex gap-2"><Check className="mt-0.5 size-4 text-lx-muted" aria-hidden />Permissions from the source are respected for every brochure</li>
        </ul>
      ) : (
        <>
          {imported !== null && (
            <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
              {imported} {imported === 1 ? "file" : "files"} imported — analysing now. You&apos;ll find {imported === 1 ? "it" : "them"} in Documents.
            </p>
          )}
          <fieldset>
            <legend className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">Available in {connector.name}</legend>
            <ul className="divide-y divide-lx-line rounded-lg border border-lx-line">
              {connector.sampleItems.map((i) => {
                const on = picked.includes(i.id);
                return (
                  <li key={i.id}>
                    <label className={cn("flex cursor-pointer items-center gap-3 px-3 py-2.5 text-[13px]", on && "bg-lx-canvas")}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setPicked((xs) => (on ? xs.filter((x) => x !== i.id) : [...xs, i.id]))}
                        className="size-4 accent-[#1E1914]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-lx-ink">{i.title}</span>
                        <span className="block truncate text-xs text-lx-muted">
                          {i.filename} · {kb(i.sizeBytes)} · updated {i.updated}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        </>
      )}
    </Dialog>
  );
}
