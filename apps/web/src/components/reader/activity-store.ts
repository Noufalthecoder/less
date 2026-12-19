"use client";

/**
 * Live reader activity that the sim store (`@/lib/sim/store`) has no actions for yet:
 * sessions + page paths, reading-friction signals, and which unanswered questions the reader
 * chose to send to the seller. Persisted (and synced across tabs) so the author's Analytics
 * tab updates while someone reads /b/northwind in another tab.
 *
 * Questions and feedback themselves live in the sim store (`recordQuestion`, `setQuestionFeedback`).
 */
import * as React from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { BROCHURE_ID } from "@/lib/sim/constants";
import { useSimStore } from "@/lib/sim/store";
import type { FrictionSignal, ReaderSession, StakeholderRoleId } from "@/lib/sim/types";

export const READER_ACTIVITY_KEY = "less-reader-activity-v1";

export interface LiveSession extends Omit<ReaderSession, "role"> {
  /** null for "Other" / skipped role. */
  role: StakeholderRoleId | null;
  roleText: string;
}

export interface LiveSignalRecord {
  sessionId: string;
  version: number;
  pageId: string;
  kind: FrictionSignal["kind"];
  at: string;
}

/** Active seconds on a page above which we record a "long dwell" signal. */
export const LONG_DWELL_SEC = 90;

interface ActivityState {
  sessions: LiveSession[];
  signals: LiveSignalRecord[];
  /** Question ids the reader explicitly shared with the seller. */
  shared: string[];
  /** blockIds per session the reader opened "Ask about this" on (to detect re-opens). */
  opened: Record<string, string[]>;
  startSession(s: Omit<LiveSession, "brochureId" | "startedAt" | "durationSec" | "pagePath" | "readerName"> & { id: string }): void;
  pageView(sessionId: string, pageId: string): void;
  addDwell(sessionId: string, pageId: string, seconds: number): void;
  signal(sessionId: string, pageId: string, kind: FrictionSignal["kind"]): void;
  explanationOpened(sessionId: string, pageId: string, blockId: string): void;
  share(questionId: string): void;
  reset(): void;
}

const now = () => new Date().toISOString();

export const useReaderActivity = create<ActivityState>()(
  persist(
    (set, get) => ({
      sessions: [],
      signals: [],
      shared: [],
      opened: {},
      startSession(s) {
        const session: LiveSession = {
          ...s,
          brochureId: BROCHURE_ID,
          startedAt: now(),
          durationSec: 0,
          pagePath: [],
          readerName: `${s.roleText} · Live`,
        };
        set((st) => ({ sessions: [...st.sessions.filter((x) => x.id !== s.id), session] }));
      },
      pageView(sessionId, pageId) {
        set((st) => ({
          sessions: st.sessions.map((x) => (x.id === sessionId ? { ...x, pagePath: [...x.pagePath, pageId] } : x)),
        }));
      },
      addDwell(sessionId, pageId, seconds) {
        set((st) => ({
          sessions: st.sessions.map((x) => (x.id === sessionId ? { ...x, durationSec: x.durationSec + seconds } : x)),
        }));
        if (seconds >= LONG_DWELL_SEC) get().signal(sessionId, pageId, "long_dwell");
      },
      signal(sessionId, pageId, kind) {
        const version = get().sessions.find((x) => x.id === sessionId)?.version ?? 0;
        set((st) => ({ signals: [...st.signals, { sessionId, version, pageId, kind, at: now() }] }));
      },
      explanationOpened(sessionId, pageId, blockId) {
        const seen = get().opened[sessionId] ?? [];
        if (seen.includes(blockId)) get().signal(sessionId, pageId, "explanation_reopened");
        set((st) => ({ opened: { ...st.opened, [sessionId]: [...seen, blockId] } }));
      },
      share(questionId) {
        set((st) => ({ shared: st.shared.includes(questionId) ? st.shared : [...st.shared, questionId] }));
      },
      reset() {
        set({ sessions: [], signals: [], shared: [], opened: {} });
      },
    }),
    {
      name: READER_ACTIVITY_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

let wired = false;

/** Rehydrate on the client, sync across tabs, and clear when the sim store's demo is reset. */
export function useReaderActivityHydrated(): boolean {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    const done = () => !cancelled && setReady(true);
    if (useReaderActivity.persist.hasHydrated()) done();
    else void Promise.resolve(useReaderActivity.persist.rehydrate()).then(done);
    if (!wired) {
      wired = true;
      window.addEventListener("storage", (e) => {
        if (e.key === READER_ACTIVITY_KEY) void useReaderActivity.persist.rehydrate();
      });
      // resetDemo() empties liveQuestions; take that as the signal to clear live activity too.
      useSimStore.subscribe((s, prev) => {
        if (prev.liveQuestions.length > 0 && s.liveQuestions.length === 0 && s.uploads.length === 0) {
          useReaderActivity.getState().reset();
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);
  return ready;
}
