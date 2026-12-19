"use client";

import { BROCHURE_ID } from "@/lib/sim/constants";
import { useSimStore } from "@/lib/sim/store";
import type { ReaderQuestion } from "@/lib/sim/types";
import { useReaderActivity } from "./activity-store";
import { asStakeholderRole, type ReaderRecorder } from "./recorder";

/**
 * ReaderRecorder backed by the sim store (questions, feedback) and the reader-activity store
 * (sessions, signals, shared-with-seller). The sim ReaderBackend already records each answered
 * question; `question()` finds that record and enriches it (citations to the asked block,
 * "not specified" → unresolved) instead of creating a duplicate.
 */
export function createSimRecorder(version: number): ReaderRecorder {
  const sim = () => useSimStore.getState();
  const act = () => useReaderActivity.getState();

  const find = (id: string) => sim().liveQuestions.find((q) => q.id === id);
  const upsert = (q: Omit<ReaderQuestion, "id" | "origin"> & { id?: string }) => {
    const { id, ...rest } = q;
    return sim().recordQuestion(id ? { ...rest, id } : rest);
  };

  return {
    startSession({ role, roleText, priorities, language, device, fallbackId }) {
      act().startSession({ id: fallbackId, version, role: asStakeholderRole(role), roleText, priorities, language, device });
      return fallbackId;
    },
    pageView: (sessionId, pageId) => act().pageView(sessionId, pageId),
    dwell: (sessionId, pageId, seconds) => act().addDwell(sessionId, pageId, seconds),
    signal: (sessionId, pageId, kind) => act().signal(sessionId, pageId, kind),
    explanationOpened: (sessionId, pageId, blockId) => act().explanationOpened(sessionId, pageId, blockId),

    question(q) {
      const existing = [...sim().liveQuestions].reverse().find((x) => x.sessionId === q.sessionId && x.text === q.text.trim());
      const base: Omit<ReaderQuestion, "id" | "origin"> & { id?: string } = existing ?? {
        sessionId: q.sessionId,
        brochureId: BROCHURE_ID,
        version,
        pageId: q.pageId,
        blockId: q.blockId,
        role: asStakeholderRole(q.role),
        channel: "text",
        language: q.language,
        text: q.text,
        answer: q.answer,
        citations: [],
        feedback: null,
        unresolved: false,
        askedAt: new Date().toISOString(),
      };
      const saved = upsert({
        ...base,
        role: base.role ?? asStakeholderRole(q.role),
        citations: q.notSpecified ? [] : base.citations.length ? base.citations : q.citations,
        unresolved: base.unresolved || q.notSpecified,
      });
      return saved.id;
    },
    feedback(questionId, rating) {
      if (find(questionId)) sim().setQuestionFeedback(questionId, rating);
    },
    shareWithSeller(questionId) {
      const q = find(questionId);
      if (q) upsert({ ...q, unresolved: true });
      act().share(questionId);
    },
  };
}
