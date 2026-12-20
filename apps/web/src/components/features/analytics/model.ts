/**
 * Author analytics (blueprint §6.4, §11, §21) — pure derivations over the seed dataset plus
 * whatever the live reader recorded during this demo session. No React here, so it is testable.
 *
 * Wording rule (§6.2, §11): reading behaviour is a *signal*, never proof of confusion or intent.
 */
import { blockLabel as labelOf } from "@/components/reader/block-label";
import {
  ANALYTICS_BY_VERSION,
  BROCHURE_V1,
  BROCHURE_V2,
  FRICTION_FINDINGS,
  PAGE_BEHAVIOUR,
  QUESTIONS,
  ROLE_LABEL,
  SESSIONS,
  buildAnalyticsSnapshot,
} from "@/lib/sim/seed";
import type {
  AnalyticsSnapshot,
  BrochureVersion,
  FrictionFinding,
  FrictionSignal,
  ReaderQuestion,
  ReaderSession,
  StakeholderRoleId,
} from "@/lib/sim/types";

export interface LiveSignal {
  version: number;
  pageId: string;
  kind: FrictionSignal["kind"];
}

export interface LiveReaderData {
  sessions: ReaderSession[];
  questions: ReaderQuestion[];
  signals?: LiveSignal[];
  /** Feedback given live on seed questions (sim store `feedbackOverrides`). */
  overrides?: Record<string, { feedback: ReaderQuestion["feedback"]; unresolved: boolean }>;
  /** Question ids the reader chose to send to the seller. */
  shared?: string[];
}

export const EMPTY_LIVE: LiveReaderData = { sessions: [], questions: [], signals: [] };

export const VERSIONS: Record<number, BrochureVersion> = { 1: BROCHURE_V1, 2: BROCHURE_V2 };

// ------------------------------------------------------------------ questions

/** Seed + live questions for a version: de-duplicated by id, newest first. Live wins on id clash. */
export function mergeQuestions(seed: ReaderQuestion[], live: ReaderQuestion[], version?: number): ReaderQuestion[] {
  const byId = new Map<string, ReaderQuestion>();
  for (const q of seed) byId.set(q.id, q);
  for (const q of live) byId.set(q.id, q);
  return [...byId.values()]
    .filter((q) => version == null || q.version === version)
    .sort((a, b) => Date.parse(b.askedAt) - Date.parse(a.askedAt));
}

/** The answer says the source is silent (live answers use the API's wording; seed answers use the author hand-off line). */
const SOURCE_SILENT_RE =
  /(does not|doesn't|do not|don't) (specify|mention|say|state|define|give|contain)|not (specified|mentioned|stated|covered)|isn't (priced|stated|defined|mentioned)|no information|send this question to the author/i;

/** Answered from the source with a citation (a "the document doesn't say" answer is honest, but not grounded). */
export function isGroundedAnswer(q: Pick<ReaderQuestion, "answer" | "citations">): boolean {
  return q.citations.length > 0 && !SOURCE_SILENT_RE.test(q.answer);
}

// ------------------------------------------------------------------ snapshot + KPIs

/** Recompute the version snapshot from seed + live data so the dashboard updates while someone reads. */
export function buildReport(version: number, live: LiveReaderData = EMPTY_LIVE, versionDoc?: BrochureVersion) {
  const v = versionDoc ?? VERSIONS[version] ?? BROCHURE_V2;
  const sessions = [...SESSIONS.filter((s) => s.version === version), ...live.sessions.filter((s) => s.version === version)];
  const overrides = live.overrides ?? {};
  const seed = QUESTIONS.map((q) => (overrides[q.id] ? { ...q, ...overrides[q.id] } : q));
  const questions = mergeQuestions(seed, live.questions, version);
  const liveSignals = (live.signals ?? []).filter((s) => s.version === version);
  const seedSnapshot = ANALYTICS_BY_VERSION[version];
  const hasLive =
    !seedSnapshot ||
    live.sessions.some((s) => s.version === version) ||
    live.questions.some((q) => q.version === version) ||
    liveSignals.length > 0 ||
    QUESTIONS.some((q) => q.version === version && overrides[q.id]);

  let snapshot: AnalyticsSnapshot | undefined = seedSnapshot;
  if (hasLive || !snapshot) {
    const base = PAGE_BEHAVIOUR[version] ?? {};
    const behaviour = Object.fromEntries(
      v.pages.map((p) => {
        const b = base[p.id] ?? { avgDwellSec: 0, longDwell: 0, scrollReversals: 0, explanationReopened: 0 };
        const n = (k: FrictionSignal["kind"]) => liveSignals.filter((s) => s.pageId === p.id && s.kind === k).length;
        return [
          p.id,
          {
            ...b,
            longDwell: b.longDwell + n("long_dwell"),
            scrollReversals: b.scrollReversals + n("scroll_reversal"),
            explanationReopened: b.explanationReopened + n("explanation_reopened"),
          },
        ];
      }),
    );
    snapshot = buildAnalyticsSnapshot({
      version,
      pages: [...v.pages].sort((a, b) => a.order - b.order).map((p) => ({ id: p.id, title: p.title })),
      sessions,
      questions,
      behaviour,
      from: seedSnapshot?.from ?? v.publishedAt ?? v.createdAt,
      to: seedSnapshot?.to ?? new Date().toISOString(),
      periodLabel: seedSnapshot?.periodLabel ?? `v${version} · since publishing`,
    });
  }

  const grounded = questions.filter(isGroundedAnswer).length;
  const kpis = {
    views: snapshot.totals.views,
    sessions: snapshot.totals.sessions,
    engagedStakeholders: new Set(sessions.map((s) => s.role)).size,
    questions: questions.length,
    groundedRate: questions.length ? grounded / questions.length : 0,
    helpRate: snapshot.totals.helpRate,
    unresolved: snapshot.totals.unresolved,
    liveQuestions: questions.filter((q) => q.origin === "live").length,
    sharedWithSeller: questions.filter((q) => (live.shared ?? []).includes(q.id)).length,
  };
  return { version: v, snapshot, questions, sessions, kpis, hasLive, shared: new Set(live.shared ?? []) };
}

export type Report = ReturnType<typeof buildReport>;
export type Kpis = Report["kpis"];

/** Relative change, rounded; null when there is no base. */
export function delta(before: number, after: number): number | null {
  if (!before) return null;
  return Math.round(((after - before) / before) * 100);
}

// ------------------------------------------------------------------ friction heat strip

export const SIGNAL_LABEL: Record<FrictionSignal["kind"], string> = {
  revisit: "Revisits",
  long_dwell: "Long dwell (active)",
  scroll_reversal: "Scroll reversals",
  explanation_reopened: "Explanations reopened",
  question: "Questions",
  not_helpful: "Not helpful / unclear",
};

export const SIGNAL_ORDER: FrictionSignal["kind"][] = [
  "revisit",
  "long_dwell",
  "scroll_reversal",
  "explanation_reopened",
  "question",
  "not_helpful",
];

/** Calm, non-judgemental band for a 0–100 composite. */
export function signalBand(score: number): { label: string; level: 0 | 1 | 2 | 3 } {
  if (score >= 60) return { label: "Many signals", level: 3 };
  if (score >= 30) return { label: "Some signals", level: 2 };
  if (score > 0) return { label: "Few signals", level: 1 };
  return { label: "Quiet", level: 0 };
}

// ------------------------------------------------------------------ explanations + recommendations

function blockLabel(version: BrochureVersion, pageId: string, blockId: string | null): string {
  const page = version.pages.find((p) => p.id === pageId);
  const block = page?.blocks.find((b) => b.id === blockId);
  if (!block) return page?.title ?? pageId;
  return labelOf(block, 70);
}

export interface RequestedExplanation {
  key: string;
  pageId: string;
  pageTitle: string;
  label: string;
  count: number;
  unresolved: number;
  sample: string;
}

/** Blocks readers asked about most (blueprint §6.4 "commonly requested explanations"). */
export function requestedExplanations(report: Report, limit = 5): RequestedExplanation[] {
  const groups = new Map<string, ReaderQuestion[]>();
  for (const q of report.questions) {
    const k = `${q.pageId}/${q.blockId ?? "page"}`;
    groups.set(k, [...(groups.get(k) ?? []), q]);
  }
  return [...groups.entries()]
    .map(([key, qs]) => ({
      key,
      pageId: qs[0]!.pageId,
      pageTitle: report.version.pages.find((p) => p.id === qs[0]!.pageId)?.title ?? qs[0]!.pageId,
      label: blockLabel(report.version, qs[0]!.pageId, qs[0]!.blockId),
      count: qs.length,
      unresolved: qs.filter((q) => q.unresolved).length,
      sample: qs[0]!.text,
    }))
    .sort((a, b) => b.count - a.count || b.unresolved - a.unresolved)
    .slice(0, limit);
}

export interface FurrowRecommendation {
  id: string;
  pageId: string;
  pageTitle: string;
  finding: FrictionFinding;
  questionCount: number;
  unresolved: number;
  /** "Pricing: 5 questions about "Standard usage" is not defined" */
  headline: string;
  action: string;
  href: string;
  resolved: boolean;
}

/** Link reader questions to Furrow AI source findings via the chunks the questions cite. */
export function furrowRecommendations(report: Report, brochureId: string, asOfVersion = report.version.version): FurrowRecommendation[] {
  const out: FurrowRecommendation[] = [];
  for (const f of FRICTION_FINDINGS) {
    const qs = report.questions.filter((q) => q.citations.includes(f.chunkId));
    const page =
      report.version.pages.find((p) => p.blocks.some((b) => b.source_chunk_ids.includes(f.chunkId))) ??
      report.version.pages.find((p) => p.id === qs[0]?.pageId);
    if (!page) continue;
    const resolved = f.resolvedInVersion != null && f.resolvedInVersion <= asOfVersion;
    if (!qs.length && (resolved || f.severity < 2)) continue;
    const n = qs.length;
    out.push({
      id: f.id,
      pageId: page.id,
      pageTitle: page.title,
      finding: f,
      questionCount: n,
      unresolved: qs.filter((q) => q.unresolved).length,
      headline: n
        ? `${page.title}: ${n} question${n === 1 ? "" : "s"} touch ${lowerFirst(f.title)}`
        : `${page.title}: ${lowerFirst(f.title)}`,
      action: f.treatment,
      href: `/app/brochures/${encodeURIComponent(brochureId)}/studio?finding=${encodeURIComponent(f.id)}`,
      resolved,
    });
  }
  return out.sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.questionCount - a.questionCount || b.finding.severity - a.finding.severity);
}

function lowerFirst(s: string) {
  if (s.startsWith('"')) return s;
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

// ------------------------------------------------------------------ seller view (§11) — cautious by construction

/** What a seller might want to clarify for each page. Phrased as topics, never as buyer states. */
const PAGE_TOPIC: Record<string, string> = {
  pg_pricing: "what the licence includes and how implementation and usage are billed",
  pg_impact: "how the savings and payback are calculated",
  pg_architecture: "where SRM Hospitals' data is stored and processed",
  pg_security: "data residency and access controls",
  pg_rollout: "the go-live timeline and support after launch",
  pg_terms: "renewal pricing and contract terms",
  pg_solution: "how the assistant hands conversations to agents",
  pg_overview: "the headline timeline and scope",
  pg_challenge: "the baseline figures",
};

/** Words the seller view must never use (blueprint §11: do not claim confusion, objection or rejection). */
export const SELLER_BANNED = /\b(confus\w*|will reject|likely to reject|rejecting|objecting|objection|unhappy|doesn'?t understand|lost interest)\b/i;

export interface SellerSuggestion {
  id: string;
  text: string;
  basis: string;
}

function roleList(roles: StakeholderRoleId[]): string {
  const labels = [...new Set(roles)].map((r) => ROLE_LABEL[r] ?? "Reader");
  if (labels.length <= 1) return labels[0] ?? "A reader";
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/**
 * Cautious next-step suggestions for the seller. Every sentence describes observed behaviour
 * ("revisited", "asked") and ends with "it may be worth…", never with a claim about the buyer's state.
 */
export function sellerSuggestions(report: Report, limit = 3): SellerSuggestion[] {
  const out: SellerSuggestion[] = [];
  const pages = [...report.snapshot.pages].sort((a, b) => b.frictionScore - a.frictionScore);

  for (const p of pages) {
    if (out.length >= limit) break;
    const revisits = p.signals.find((s) => s.kind === "revisit")?.count ?? 0;
    const topic = PAGE_TOPIC[p.pageId] ?? "this section";
    const visitors = report.sessions.filter((s) => s.pagePath.filter((x) => x === p.pageId).length > 1).map((s) => s.role);
    const unresolvedQs = report.questions.filter((q) => q.pageId === p.pageId && q.unresolved);
    if (revisits >= 2) {
      out.push({
        id: `revisit-${p.pageId}`,
        text: `${visitors.length === 1 ? `The ${roleList(visitors)}` : "Buyers"} revisited the ${p.pageTitle.toLowerCase()} section several times. It may be worth clarifying ${topic}.`,
        basis: `${revisits} revisits · ${p.questions} question${p.questions === 1 ? "" : "s"}`,
      });
    } else if (unresolvedQs.length) {
      out.push({
        id: `unresolved-${p.pageId}`,
        text: `${roleList(unresolvedQs.flatMap((q) => (q.role ? [q.role] : [])))} asked about ${p.pageTitle.toLowerCase()} and the document did not answer. It may be worth following up on ${topic}.`,
        basis: `${unresolvedQs.length} unanswered`,
      });
    }
  }
  const shared = report.questions.filter((q) => report.shared.has(q.id));
  if (shared.length) {
    out.unshift({
      id: "shared-live",
      text: `A reader sent ${shared.length === 1 ? "a question" : `${shared.length} questions`} to your team from the proposal. It may be worth replying before the next conversation.`,
      basis: `“${shared[0]!.text}”`,
    });
  }
  return out.slice(0, limit).filter((s) => !SELLER_BANNED.test(s.text));
}

// ------------------------------------------------------------------ per role

export function roleRows(report: Report) {
  return report.snapshot.roles
    .filter((r) => r.sessions > 0 || r.questions > 0)
    .map((r) => ({
      ...r,
      label: ROLE_LABEL[r.role],
      topPages: r.topPageIds.map((id) => report.version.pages.find((p) => p.id === id)?.title ?? id),
    }));
}
