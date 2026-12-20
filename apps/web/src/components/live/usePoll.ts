"use client";

import * as React from "react";
import { errorText } from "@/lib/live/api";

/**
 * Load `fn` now, then again every `intervalMs` while `keepPolling(data)` is true.
 * `reload()` fetches immediately (and resumes polling if needed).
 */
export function usePoll<T>(
  fn: () => Promise<T>,
  deps: React.DependencyList,
  { intervalMs = 3000, keepPolling }: { intervalMs?: number; keepPolling?: (data: T) => boolean } = {},
) {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);
  const fnRef = React.useRef(fn);
  const keepRef = React.useRef(keepPolling);
  React.useEffect(() => {
    fnRef.current = fn;
    keepRef.current = keepPolling;
  });

  React.useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      try {
        const d = await fnRef.current();
        if (cancelled) return;
        setData(d);
        setError(null);
        if (keepRef.current?.(d)) timer = setTimeout(run, intervalMs);
      } catch (e) {
        if (cancelled) return;
        setError(errorText(e));
        timer = setTimeout(run, intervalMs * 2);
      }
    };
    void run();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, intervalMs]);

  const reload = React.useCallback(() => setTick((t) => t + 1), []);
  return { data, error, reload, loading: data === null && error === null };
}
