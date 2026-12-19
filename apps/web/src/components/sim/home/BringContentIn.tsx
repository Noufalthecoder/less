"use client";

import { ArrowRight, CloudUpload, FileText, Loader2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { Pill, Section } from "@/components/sim/ui";
import { CONNECTORS } from "@/lib/sim/seed";
import { useSimHydrated, useSimStore } from "@/lib/sim/store";
import type { ConnectorId, ConnectorInfo } from "@/lib/sim/types";
import { cn } from "@/lib/utils";
import { ConnectDialog } from "./ConnectDialog";

const MONOGRAM: Record<ConnectorId, string> = { paperflite: "Pf", google_drive: "GD", salesforce: "SF" };
const ORIGIN_LABEL: Record<string, string> = { upload: "Upload", paperflite: "Paperflite", google_drive: "Google Drive", salesforce: "Salesforce" };

const tile =
  "group flex min-h-[112px] flex-col rounded-xl border border-lx-line bg-white p-4 text-left transition-colors hover:border-lx-coral/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40";

export function BringContentIn() {
  const hydrated = useSimHydrated();
  const uploads = useSimStore((s) => s.uploads);
  const connections = useSimStore((s) => s.connections);
  const [active, setActive] = React.useState<ConnectorInfo | null>(null);

  const recent = hydrated ? uploads.slice(0, 4) : [];

  return (
    <Section title="Bring content in" description="Upload a document or connect the library where your content already lives.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/app/documents" className={cn(tile, "col-span-2 border-dashed lg:col-span-1")}>
          <span className="grid size-8 place-items-center rounded-lg bg-lx-cream text-lx-accent-ink">
            <CloudUpload className="size-4" aria-hidden />
          </span>
          <span className="mt-3 text-sm font-medium text-lx-ink">Upload a file</span>
          <span className="mt-0.5 text-xs text-lx-muted">PDF or text · real extraction</span>
        </Link>

        {CONNECTORS.map((c) => {
          const on = hydrated && connections[c.id]?.status === "connected";
          return (
            <button key={c.id} type="button" onClick={() => setActive(c)} className={tile}>
              <span className="flex items-center justify-between gap-2">
                <span aria-hidden className="grid size-8 place-items-center rounded-lg border border-lx-line bg-lx-canvas text-[11px] font-semibold tracking-tight text-lx-ink">
                  {MONOGRAM[c.id]}
                </span>
                {on ? <Pill tone="success">Connected</Pill> : <Pill>Simulated</Pill>}
              </span>
              <span className="mt-3 text-sm font-medium text-lx-ink">{c.name}</span>
              <span className="mt-0.5 flex items-center gap-1 text-xs text-lx-muted">
                {on ? "Import files" : "Connect"}
                <ArrowRight aria-hidden className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          );
        })}
      </div>

      {recent.length > 0 && (
        <div className="mt-4 border-t border-lx-line pt-3">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">Added in this session</p>
          <ul className="divide-y divide-lx-line">
            {recent.map((u) => (
              <li key={u.id} className="flex items-center gap-3 py-2 text-[13px]">
                <FileText className="size-4 shrink-0 text-lx-muted" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-lx-ink">{u.title}</span>
                <span className="hidden text-xs text-lx-muted sm:inline">{ORIGIN_LABEL[u.origin]}</span>
                {u.status === "analysed" ? (
                  <Pill tone="success">{u.origin === "upload" ? "Extracted" : "Analysed"}</Pill>
                ) : (
                  <Pill>
                    <Loader2 className="size-3 animate-spin" aria-hidden /> Analysing
                  </Pill>
                )}
              </li>
            ))}
          </ul>
          <Link href="/app/documents" className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-medium text-lx-accent-ink hover:underline">
            All documents <ArrowRight className="size-3" aria-hidden />
          </Link>
        </div>
      )}

      {active && <ConnectDialog connector={active} open={!!active} onOpenChange={(o) => !o && setActive(null)} />}
    </Section>
  );
}
