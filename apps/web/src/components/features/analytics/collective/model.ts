/**
 * Collective intelligence (blueprint §10): the buying committee's shared view, derived from the
 * seed insight (written after v1 reading) and, for "now", the v2 revisions + live questions.
 * Pure functions; every item says whether it is a source fact, a recommendation or missing information.
 */
import {
  COLLECTIVE_INSIGHT,
  CONFLICTS,
  QUESTIONS,
  REQUIREMENTS,
  REQUIREMENTS_BY_ID,
  ROLE_IDS,
} from "@/lib/sim/seed";
import type {
  Conflict,
  ReaderQuestion,
  RecommendedAction,
  Requirement,
  RequirementStatus,
  StakeholderRoleId,
} from "@/lib/sim/types";

export type Basis = RecommendedAction["basis"];

export const BASIS_LABEL: Record<Basis, string> = {
  source_fact: "Source-backed fact",
  recommendation: "Recommendation",
  missing_information: "Missing information",
};

/** Requirement status as of a version (seed `status` = v1 source analysis; `afterRevision` applies from its version). */
export function statusAt(r: Requirement, version: number): { status: RequirementStatus; evidence: string[]; note?: string } {
  if (r.afterRevision && version >= r.afterRevision.version) {
    return { status: r.afterRevision.status, evidence: r.afterRevision.evidence, note: r.afterRevision.note };
  }
  return { status: r.status, evidence: r.evidence };
}

/** 0–1: addressed = 1, partial = ½, gap = 0, averaged over all stakeholder requirements. Indicative only. */
export function readiness(version: number): number {
  const score = REQUIREMENTS.reduce((n, r) => {
    const s = statusAt(r, version).status;
    return n + (s === "addressed" ? 1 : s === "partial" ? 0.5 : 0);
  }, 0);
  return REQUIREMENTS.length ? score / REQUIREMENTS.length : 0;
}

export function conflictOpen(c: Conflict, version: number) {
  return !(c.closedInVersion != null && version >= c.closedInVersion);
}

export function actionDone(a: RecommendedAction, version: number) {
  return a.doneInVersion != null && version >= a.doneInVersion;
}

export interface CollectiveView {
  version: number;
  readiness: number;
  sharedPriorities: typeof COLLECTIVE_INSIGHT.sharedPriorities;
  conflicts: (Conflict & { open: boolean })[];
  unmet: (Requirement & { now: ReturnType<typeof statusAt> })[];
  needsEvidence: (Requirement & { now: ReturnType<typeof statusAt> })[];
  unanswered: ReaderQuestion[];
  actions: (RecommendedAction & { done: boolean })[];
  rows: (typeof COLLECTIVE_INSIGHT.stakeholderRows[number] & { status: RequirementStatus | null })[];
  counts: { requirements: number; addressed: number; evidence: number; questions: number };
  byRole: Record<StakeholderRoleId, { requirements: number; open: number; questions: number }>;
}

/**
 * Build the collective view "as of" a version. `liveQuestions` (from the reader during the demo)
 * are added to the unanswered list when unresolved.
 */
export function buildCollective(version: number, liveQuestions: ReaderQuestion[] = []): CollectiveView {
  const reqs = REQUIREMENTS.map((r) => ({ ...r, now: statusAt(r, version) }));
  const questions = [...QUESTIONS.filter((q) => q.version <= version), ...liveQuestions];
  // Only the latest version's open questions are "still unanswered"; earlier ones were superseded by revisions.
  const unanswered = questions
    .filter((q) => q.unresolved && (q.version === version || q.origin === "live"))
    .sort((a, b) => Date.parse(b.askedAt) - Date.parse(a.askedAt));

  const byRole = Object.fromEntries(
    ROLE_IDS.map((role) => [
      role,
      {
        requirements: reqs.filter((r) => r.role === role).length,
        open: reqs.filter((r) => r.role === role && r.now.status !== "addressed").length,
        questions: questions.filter((q) => q.role === role && q.version === version).length,
      },
    ]),
  ) as CollectiveView["byRole"];

  return {
    version,
    readiness: readiness(version),
    sharedPriorities: COLLECTIVE_INSIGHT.sharedPriorities,
    conflicts: CONFLICTS.map((c) => ({ ...c, open: conflictOpen(c, version) })),
    unmet: reqs.filter((r) => r.now.status === "gap"),
    needsEvidence: reqs.filter((r) => r.now.status === "partial"),
    unanswered,
    actions: COLLECTIVE_INSIGHT.recommendedActions.map((a) => ({ ...a, done: actionDone(a, version) })),
    rows: COLLECTIVE_INSIGHT.stakeholderRows.map((row) => ({
      ...row,
      status: row.requirementId ? statusAt(REQUIREMENTS_BY_ID[row.requirementId]!, version).status : null,
    })),
    counts: {
      requirements: reqs.length,
      addressed: reqs.filter((r) => r.now.status === "addressed").length,
      evidence: new Set(reqs.flatMap((r) => r.now.evidence)).size,
      questions: questions.filter((q) => q.version === version || q.origin === "live").length,
    },
    byRole,
  };
}
