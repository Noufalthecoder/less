"use client";

import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import { useReaderActivity, useReaderActivityHydrated } from "@/components/reader/activity-store";
import { useSimHydrated, useSimStore } from "@/lib/sim/store";
import type { ReaderSession, StakeholderRoleId } from "@/lib/sim/types";
import type { LiveReaderData } from "./model";

/** Everything the live reader recorded this session (sim store + reader activity), ready for `buildReport`. */
export function useLiveReaderData(): { data: LiveReaderData; ready: boolean } {
  const simReady = useSimHydrated();
  const actReady = useReaderActivityHydrated();
  const { questions, overrides } = useSimStore(useShallow((s) => ({ questions: s.liveQuestions, overrides: s.feedbackOverrides })));
  const { sessions, signals, shared } = useReaderActivity(useShallow((s) => ({ sessions: s.sessions, signals: s.signals, shared: s.shared })));

  const data = React.useMemo<LiveReaderData>(
    () => ({
      questions,
      overrides,
      shared,
      // "Other"/skipped readers still count as sessions; they have no stakeholder role.
      sessions: sessions.map((s): ReaderSession => ({
        id: s.id,
        brochureId: s.brochureId,
        version: s.version,
        role: (s.role ?? "other") as StakeholderRoleId,
        readerName: s.readerName,
        priorities: s.priorities,
        language: s.language,
        startedAt: s.startedAt,
        durationSec: s.durationSec,
        pagePath: s.pagePath,
        device: s.device,
      })),
      signals: signals.map((s) => ({ version: s.version, pageId: s.pageId, kind: s.kind })),
    }),
    [questions, overrides, shared, sessions, signals],
  );
  return { data, ready: simReady && actReady };
}
