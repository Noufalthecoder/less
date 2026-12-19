"use client";

import * as React from "react";
import { useBrochureVersions, usePublishSettings, useSimStore } from "@/lib/sim/store";
import type { BrochureVersion } from "@/lib/sim/types";

export type VersionState = "live" | "superseded" | "draft";

/** Versions that have ever been live: seed publish dates plus publishes made during the demo. */
export function usePublishedVersions(brochureId: string): { published: Set<number>; publishedAt: (v: number) => string | undefined } {
  const versions = useBrochureVersions(brochureId);
  const log = useSimStore((s) => s.publishLog);
  return React.useMemo(() => {
    const at = new Map<number, string>();
    for (const v of versions) if (v.publishedAt) at.set(v.version, v.publishedAt);
    for (const e of log) if (e.brochureId === brochureId && !at.has(e.version)) at.set(e.version, e.at);
    return { published: new Set(at.keys()), publishedAt: (v: number) => at.get(v) };
  }, [versions, log, brochureId]);
}

export function versionState(v: BrochureVersion, liveVersion: number, published: Set<number>): VersionState {
  if (v.version === liveVersion) return "live";
  return published.has(v.version) ? "superseded" : "draft";
}

export const VERSION_STATE_LABEL: Record<VersionState, string> = { live: "Live", superseded: "Superseded", draft: "Draft" };

export interface BrochureStatus {
  label: string;
  tone: "success" | "neutral" | "accent";
  /** Has unpublished changes (draft edits or a saved version newer than live). */
  pending: boolean;
}

export function brochureStatus(liveVersion: number, latestVersion: number, hasDraft: boolean): BrochureStatus {
  const pending = hasDraft || latestVersion > liveVersion;
  if (liveVersion <= 0) return { label: hasDraft ? "Draft · edited" : "Draft", tone: "neutral", pending: true };
  if (pending) return { label: `Live v${liveVersion} · edited, unpublished`, tone: "accent", pending };
  return { label: `Live · v${liveVersion}`, tone: "success", pending };
}

/** Live version number (0 = never published) for a brochure. */
export function useLiveNumber(brochureId: string): number {
  return usePublishSettings(brochureId).liveVersion;
}

const rtf = typeof Intl !== "undefined" ? new Intl.RelativeTimeFormat("en", { numeric: "auto" }) : null;

/** "2 min ago", "yesterday", or a date for older timestamps. */
export function timeAgo(iso: string | undefined, now = Date.now()): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  const sec = Math.round((t - now) / 1000);
  const abs = Math.abs(sec);
  if (!rtf) return new Date(iso).toLocaleString();
  // Seed timestamps can sit slightly in the future of the demo machine's clock.
  if (sec > 0 || abs < 45) return "just now";
  if (abs < 3600) return rtf.format(Math.round(sec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), "hour");
  if (abs < 7 * 86400) return rtf.format(Math.round(sec / 86400), "day");
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
