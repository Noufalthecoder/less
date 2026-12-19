/**
 * Analytics snapshots (demo data). Counts (views, questions, feedback, unresolved, per-role) are
 * DERIVED from the seed sessions/questions so every screen agrees; only dwell and scroll
 * behaviour is hand-authored. Use `buildAnalyticsSnapshot` to recompute including live questions.
 */
import { BROCHURE_ID, DATES } from "../constants";
import type { AnalyticsSnapshot, PageAnalytics, ReaderQuestion, ReaderSession, RoleEngagement, StakeholderRoleId } from "../types";
import { BROCHURE_V1, BROCHURE_V2 } from "./brochure";
import { QUESTIONS, SESSIONS } from "./reader";
import { ROLE_IDS } from "./stakeholders";

export interface PageBehaviour {
  avgDwellSec: number;
  longDwell: number;
  scrollReversals: number;
  explanationReopened: number;
}

/** Hand-authored reading behaviour per version/page (the only non-derived analytics inputs). */
export const PAGE_BEHAVIOUR: Record<number, Record<string, PageBehaviour>> = {
  1: {
    pg_overview: { avgDwellSec: 48, longDwell: 0, scrollReversals: 1, explanationReopened: 0 },
    pg_challenge: { avgDwellSec: 52, longDwell: 0, scrollReversals: 0, explanationReopened: 0 },
    pg_solution: { avgDwellSec: 75, longDwell: 1, scrollReversals: 1, explanationReopened: 0 },
    pg_architecture: { avgDwellSec: 142, longDwell: 2, scrollReversals: 3, explanationReopened: 1 },
    pg_rollout: { avgDwellSec: 96, longDwell: 1, scrollReversals: 2, explanationReopened: 1 },
    pg_pricing: { avgDwellSec: 188, longDwell: 4, scrollReversals: 7, explanationReopened: 3 },
    pg_impact: { avgDwellSec: 121, longDwell: 2, scrollReversals: 4, explanationReopened: 2 },
    pg_terms: { avgDwellSec: 84, longDwell: 1, scrollReversals: 2, explanationReopened: 1 },
  },
  2: {
    pg_overview: { avgDwellSec: 41, longDwell: 0, scrollReversals: 0, explanationReopened: 0 },
    pg_challenge: { avgDwellSec: 45, longDwell: 0, scrollReversals: 0, explanationReopened: 0 },
    pg_solution: { avgDwellSec: 60, longDwell: 0, scrollReversals: 0, explanationReopened: 0 },
    pg_architecture: { avgDwellSec: 88, longDwell: 0, scrollReversals: 1, explanationReopened: 0 },
    pg_security: { avgDwellSec: 94, longDwell: 1, scrollReversals: 1, explanationReopened: 0 },
    pg_rollout: { avgDwellSec: 72, longDwell: 0, scrollReversals: 1, explanationReopened: 0 },
    pg_pricing: { avgDwellSec: 109, longDwell: 1, scrollReversals: 2, explanationReopened: 0 },
    pg_impact: { avgDwellSec: 98, longDwell: 1, scrollReversals: 1, explanationReopened: 1 },
    pg_terms: { avgDwellSec: 70, longDwell: 0, scrollReversals: 1, explanationReopened: 0 },
  },
};

const isRated = (q: ReaderQuestion) => q.feedback !== null;

export function buildAnalyticsSnapshot(args: {
  version: number;
  pages: { id: string; title: string }[];
  sessions: ReaderSession[];
  questions: ReaderQuestion[];
  behaviour: Record<string, PageBehaviour>;
  from: string;
  to: string;
  periodLabel: string;
}): AnalyticsSnapshot {
  const { version, sessions, questions, behaviour } = args;

  const pages: PageAnalytics[] = args.pages.map((pg) => {
    const views = sessions.reduce((n, s) => n + s.pagePath.filter((x) => x === pg.id).length, 0);
    const revisits = sessions.reduce((n, s) => n + Math.max(0, s.pagePath.filter((x) => x === pg.id).length - 1), 0);
    const qs = questions.filter((q) => q.pageId === pg.id);
    const unresolved = qs.filter((q) => q.unresolved).length;
    const helpful = qs.filter((q) => q.feedback === "helpful").length;
    const notHelpful = qs.filter((q) => q.feedback === "not_helpful" || q.feedback === "unclear").length;
    const b = behaviour[pg.id] ?? { avgDwellSec: 0, longDwell: 0, scrollReversals: 0, explanationReopened: 0 };
    const raw = revisits * 8 + b.longDwell * 6 + b.scrollReversals * 4 + b.explanationReopened * 5 + qs.length * 4 + unresolved * 8 + notHelpful * 6;
    return {
      pageId: pg.id,
      pageTitle: pg.title,
      views,
      avgDwellSec: b.avgDwellSec,
      questions: qs.length,
      unresolved,
      helpful,
      notHelpful,
      signals: [
        { kind: "revisit", count: revisits },
        { kind: "long_dwell", count: b.longDwell },
        { kind: "scroll_reversal", count: b.scrollReversals },
        { kind: "explanation_reopened", count: b.explanationReopened },
        { kind: "question", count: qs.length },
        { kind: "not_helpful", count: notHelpful },
      ],
      frictionScore: Math.min(100, raw),
    };
  });

  const roles: RoleEngagement[] = ROLE_IDS.map((role: StakeholderRoleId) => {
    const ss = sessions.filter((s) => s.role === role);
    const qs = questions.filter((q) => q.role === role);
    const counts = new Map<string, number>();
    ss.forEach((s) => s.pagePath.forEach((p) => counts.set(p, (counts.get(p) ?? 0) + 1)));
    return {
      role,
      sessions: ss.length,
      pagesViewed: ss.reduce((n, s) => n + s.pagePath.length, 0),
      avgDwellSec: ss.length ? Math.round(ss.reduce((n, s) => n + s.durationSec, 0) / ss.length) : 0,
      questions: qs.length,
      unresolved: qs.filter((q) => q.unresolved).length,
      topPageIds: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p]) => p),
    };
  });

  const helpful = questions.filter((q) => q.feedback === "helpful").length;
  const notHelpful = questions.filter((q) => q.feedback === "not_helpful").length;
  const unclear = questions.filter((q) => q.feedback === "unclear").length;
  const rated = questions.filter(isRated).length;
  const totalViews = pages.reduce((n, p) => n + p.views, 0);

  return {
    brochureId: BROCHURE_ID,
    version,
    periodLabel: args.periodLabel,
    from: args.from,
    to: args.to,
    demo: true,
    totals: {
      views: totalViews,
      sessions: sessions.length,
      uniqueReaders: new Set(sessions.map((s) => s.role)).size,
      questions: questions.length,
      helpful,
      notHelpful,
      unclear,
      helpRate: rated ? helpful / rated : 0,
      unresolved: questions.filter((q) => q.unresolved).length,
      avgDwellSec: sessions.length ? Math.round(sessions.reduce((n, s) => n + s.durationSec, 0) / sessions.length) : 0,
      frictionSignals: pages.reduce((n, p) => n + p.signals.reduce((m, s) => m + s.count, 0), 0),
    },
    pages,
    roles,
  };
}

const pagesOf = (v: typeof BROCHURE_V1) => [...v.pages].sort((a, b) => a.order - b.order).map((p) => ({ id: p.id, title: p.title }));

export const ANALYTICS_V1: AnalyticsSnapshot = buildAnalyticsSnapshot({
  version: 1,
  pages: pagesOf(BROCHURE_V1),
  sessions: SESSIONS.filter((s) => s.version === 1),
  questions: QUESTIONS.filter((q) => q.version === 1),
  behaviour: PAGE_BEHAVIOUR[1]!,
  from: DATES.v1ReadFrom,
  to: DATES.v1ReadTo,
  periodLabel: "v1 · 26 Nov – 5 Dec",
});

export const ANALYTICS_V2: AnalyticsSnapshot = buildAnalyticsSnapshot({
  version: 2,
  pages: pagesOf(BROCHURE_V2),
  sessions: SESSIONS.filter((s) => s.version === 2),
  questions: QUESTIONS.filter((q) => q.version === 2),
  behaviour: PAGE_BEHAVIOUR[2]!,
  from: DATES.v2ReadFrom,
  to: DATES.v2ReadTo,
  periodLabel: "v2 · 9 – 18 Dec",
});

export const ANALYTICS_BY_VERSION: Record<number, AnalyticsSnapshot> = { 1: ANALYTICS_V1, 2: ANALYTICS_V2 };
