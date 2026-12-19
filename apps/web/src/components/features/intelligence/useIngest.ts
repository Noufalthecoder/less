"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { useSimStore } from "@/lib/sim/store";
import type { DocumentStatus as SimStatus, UploadedDocumentMeta } from "@/lib/sim/types";
import type { DocumentStatus as ApiStatus } from "@/lib/types";

import type { PipelineState } from "./IngestionStages";
import { type UploadLink, setUploadLink, useUploadLinks } from "./uploadLinks";

const TO_SIM: Record<ApiStatus, SimStatus> = { uploaded: "uploaded", processing: "processing", ready: "analysed", failed: "failed" };

export const ACCEPT = ".pdf,.docx,.pptx,.txt,.md";
const EXT = /\.(pdf|docx|pptx|txt|md)$/i;

export function pipelineState(link: UploadLink | undefined): PipelineState {
  if (!link || link.mode === "local") return "local";
  switch (link.apiStatus) {
    case "ready":
      return "extracted";
    case "failed":
      return "failed";
    case "processing":
      return "processing";
    default:
      return "received";
  }
}

export function uploadStatusLabel(link: UploadLink | undefined): string {
  if (!link) return "Uploading";
  if (link.mode === "local") return "Stored locally";
  return { uploaded: "Queued", processing: "Processing", ready: "Extracted", failed: "Failed" }[link.apiStatus ?? "uploaded"];
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("The ingestion service did not respond.")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/**
 * Upload a file: register it in the demo store, send it to the real ingestion API if it is
 * reachable (else keep metadata locally), and report which happened.
 */
export function useUploadFile() {
  const addUpload = useSimStore((s) => s.addUpload);
  const setUploadStatus = useSimStore((s) => s.setUploadStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (file: File): Promise<UploadedDocumentMeta | null> => {
      setError(null);
      if (!EXT.test(file.name)) {
        setError(`“${file.name}” isn't supported here. Use PDF, DOCX, PPTX, TXT or Markdown.`);
        return null;
      }
      setBusy(true);
      const meta = addUpload({ filename: file.name, mimeType: file.type || "application/octet-stream", sizeBytes: file.size });
      try {
        const doc = await withTimeout(api.uploadDocument(file), 15000);
        setUploadLink(meta.id, { mode: "api", apiId: doc.id, apiStatus: doc.status, pageCount: doc.page_count });
        setUploadStatus(meta.id, TO_SIM[doc.status]);
      } catch (e) {
        if (e instanceof ApiError) {
          // The service answered but rejected the file: report its reason, don't pretend it was offline.
          setUploadLink(meta.id, { mode: "api", apiStatus: "failed", error: e.message });
          setUploadStatus(meta.id, "failed");
        } else {
          setUploadLink(meta.id, { mode: "local", error: e instanceof Error ? e.message : "Upload failed" });
          setUploadStatus(meta.id, "uploaded");
        }
      } finally {
        setBusy(false);
      }
      return meta;
    },
    [addUpload, setUploadStatus],
  );

  return { upload, busy, error };
}

/** Poll the API for uploads that are still being processed (real status — nothing simulated). */
export function usePollUploads(ids: string[]) {
  const links = useUploadLinks();
  const setUploadStatus = useSimStore((s) => s.setUploadStatus);
  const pending = ids.filter((id) => {
    const l = links[id];
    return l?.mode === "api" && l.apiId && (l.apiStatus === "uploaded" || l.apiStatus === "processing");
  });
  const key = pending.join(",");

  useEffect(() => {
    if (!key) return;
    let stopped = false;
    const tick = async () => {
      for (const id of key.split(",")) {
        const apiId = links[id]?.apiId;
        if (!apiId) continue;
        try {
          const d = await api.getDocument(apiId);
          if (stopped) return;
          setUploadLink(id, { apiStatus: d.status, pageCount: d.page_count });
          setUploadStatus(id, TO_SIM[d.status]);
        } catch {
          /* transient: try again next tick */
        }
      }
    };
    const t = window.setInterval(tick, 2500);
    void tick();
    return () => {
      stopped = true;
      window.clearInterval(t);
    };
    // links is read at tick time; re-subscribing on every link change would reset the interval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setUploadStatus]);

  return links;
}
