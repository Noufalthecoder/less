"use client";

import * as React from "react";
import type { Page } from "@/lib/types";
import {
  collectSegments,
  subscribeTranslations,
  translatePages,
  translateSegments,
  translateText,
  translationRevision,
} from "./translate";

export interface TranslationStatus {
  /** Segments are still being fetched (what is cached is already shown). */
  loading: boolean;
  error: string | null;
  retry: () => void;
}

const AUTO_RETRY_MS = [15_000, 45_000, 90_000];

/** Re-render whenever any translation lands in the cache. */
function useRevision() {
  return React.useSyncExternalStore(subscribeTranslations, translationRevision, () => 0);
}

/** Fetch the uncached `segments` for `lang`; results land in the shared cache. */
function useEnsureTranslated(segments: string[], lang: string): TranslationStatus {
  const [attempt, setAttempt] = React.useState(0);
  const [done, setDone] = React.useState<{ segments: string[]; lang: string; attempt: number; error: string | null } | null>(null);

  React.useEffect(() => {
    if (lang === "en" || !segments.length) return;
    let live = true;
    // No abort on cleanup: a finished request still fills the cache for the next render.
    translateSegments(segments, lang).then(
      () => live && setDone({ segments, lang, attempt, error: null }),
      (e: unknown) => live && setDone({ segments, lang, attempt, error: e instanceof Error ? e.message : "Translation failed." }),
    );
    return () => {
      live = false;
    };
  }, [segments, lang, attempt]);

  const retry = React.useCallback(() => setAttempt((a) => a + 1), []);
  const settled = done?.segments === segments && done.lang === lang && done.attempt === attempt;
  const error = settled ? done.error : null;

  // The free endpoint blocks bursts for a few minutes: retry on our own, spaced out.
  const [auto, setAuto] = React.useState({ segments, lang, n: 0 });
  const autoN = auto.segments === segments && auto.lang === lang ? auto.n : 0;
  const nextDelay = AUTO_RETRY_MS[autoN];
  React.useEffect(() => {
    if (!error || nextDelay === undefined) return;
    const t = window.setTimeout(() => {
      setAuto({ segments, lang, n: autoN + 1 });
      retry();
    }, nextDelay);
    return () => window.clearTimeout(t);
  }, [error, nextDelay, autoN, segments, lang, retry]);
  const willRetry = !!error && nextDelay !== undefined;

  return {
    loading: lang !== "en" && segments.length > 0 && !settled,
    error: error && (willRetry ? `${error} Retrying automatically…` : error),
    retry,
  };
}

/** Pages in `lang` (structure and ids unchanged). Edited text is re-translated automatically. */
export function useTranslatedPages(pages: Page[], lang: string): { pages: Page[] } & TranslationStatus {
  const rev = useRevision();
  const segments = React.useMemo(() => (lang === "en" ? [] : collectSegments(pages)), [pages, lang]);
  const status = useEnsureTranslated(segments, lang);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` re-runs this when the cache fills
  const translated = React.useMemo(() => translatePages(pages, lang), [pages, lang, rev]);
  return { pages: translated, ...status };
}

/** Interface strings in `lang`: `tr(s)` returns the translation, or `s` until it arrives. */
export function useTranslatedStrings(strings: string[], lang: string): { tr: (s: string) => string } & TranslationStatus {
  const rev = useRevision();
  const key = strings.join("\u0001");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content, not identity
  const segments = React.useMemo(() => (lang === "en" ? [] : strings.map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean)), [key, lang]);
  const status = useEnsureTranslated(segments, lang);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` re-runs this when the cache fills
  const tr = React.useCallback((s: string) => translateText(s, lang), [lang, rev]);
  return { tr, ...status };
}
