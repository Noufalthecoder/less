"use client";

import * as React from "react";

const noop = () => () => {};

/** window.location.origin on the client, "" during SSR (no hydration mismatch). */
export function useOrigin(): string {
  return React.useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );
}

/** Copy text to the clipboard; `copied` holds the last copied key for ~1.6s. */
export function useCopy() {
  const [copied, setCopied] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copy = React.useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard can be unavailable (http, iframe): fall back to a hidden textarea.
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(key);
  }, []);
  return { copied, copy };
}
