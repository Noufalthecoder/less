"use client";

/**
 * Per-upload link to the real ingestion API, kept beside the shared sim store (which only holds
 * UploadedDocumentMeta). Stored in localStorage so the status survives navigation.
 *
 * TODO(foundation): fold `apiId`, `pageCount` and `mode` into UploadedDocumentMeta via a store action
 * (e.g. `linkUpload(id, { apiId, pageCount, mode })`) and drop this module.
 */
import { useSyncExternalStore } from "react";

import type { DocumentStatus as ApiStatus } from "@/lib/types";

export interface UploadLink {
  /** "api" = accepted by the FastAPI ingestion service; "local" = service unreachable, metadata only. */
  mode: "api" | "local";
  apiId?: string;
  apiStatus?: ApiStatus;
  pageCount?: number | null;
  error?: string;
}

const KEY = "less-intel-upload-links-v1";
const listeners = new Set<() => void>();
let cache: Record<string, UploadLink> | null = null;

function read(): Record<string, UploadLink> {
  if (cache) return cache;
  try {
    cache = typeof window === "undefined" ? {} : (JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, UploadLink>);
  } catch {
    cache = {};
  }
  return cache;
}

export function setUploadLink(id: string, patch: UploadLink | Partial<UploadLink>) {
  const next = { ...read(), [id]: { ...(read()[id] ?? { mode: "local" }), ...patch } as UploadLink };
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full / disabled: keep in memory */
  }
  listeners.forEach((l) => l());
}

const EMPTY: Record<string, UploadLink> = {};

export function useUploadLinks(): Record<string, UploadLink> {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => EMPTY,
  );
}
