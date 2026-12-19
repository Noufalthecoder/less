"use client";

import * as React from "react";
import type { ReaderBackend } from "@/lib/api";
import type { ReaderEvent } from "@/lib/types";

/** Buffers reader analytics events and flushes them in batches (every 10 s, and when the tab is hidden). */
export function useEventQueue(backend: ReaderBackend, sessionId: string | null) {
  const queue = React.useRef<ReaderEvent[]>([]);

  const flush = React.useCallback(() => {
    if (!sessionId || queue.current.length === 0) return;
    const events = queue.current.splice(0, queue.current.length);
    backend.events({ session_id: sessionId, events }).catch(() => {
      // Re-queue on failure; drop if the buffer grows too large.
      if (queue.current.length < 500) queue.current.unshift(...events);
    });
  }, [backend, sessionId]);

  React.useEffect(() => {
    if (!sessionId) return;
    const id = window.setInterval(flush, 10_000);
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush, sessionId]);

  return React.useCallback((e: Omit<ReaderEvent, "ts">) => {
    queue.current.push({ ...e, ts: new Date().toISOString() });
  }, []);
}
