/**
 * Reader personalisation (blueprint §7, §9.2–9.3): the same published brochure, a different path.
 * Pure functions so they can be unit-tested; no facts are changed, only order and emphasis.
 */
import { ROLE_IDS, ROLE_LABEL, roleFromLabel } from "@/lib/sim/seed/stakeholders";
import type { StakeholderRoleId } from "@/lib/sim/types";
import type { Page } from "@/lib/types";

export type ReaderRole = StakeholderRoleId | "other";

export const READER_ROLES: { id: ReaderRole; label: string }[] = [
  ...ROLE_IDS.map((id) => ({ id, label: ROLE_LABEL[id] })),
  { id: "other", label: "Other" },
];

/** Priority chips (blueprint §9.2). */
export const READER_PRIORITIES = [
  "ROI",
  "Cost",
  "Security",
  "Customer value",
  "Technical feasibility",
  "Implementation time",
] as const;

/** Default priorities pre-selected when arriving with ?role=. */
export const ROLE_DEFAULT_PRIORITIES: Record<StakeholderRoleId, string[]> = {
  ceo: ["ROI", "Customer value"],
  cfo: ["Cost", "ROI"],
  cto: ["Security", "Technical feasibility"],
  pm: ["Customer value", "Implementation time"],
  procurement: ["Cost"],
  ops: ["Implementation time"],
};

/** `?role=cfo`, `?role=CFO` or `?role=Product%20Manager` → role id. Unknown → null. */
export function parseRoleParam(value: string | string[] | null | undefined): StakeholderRoleId | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v) return null;
  const t = v.trim().toLowerCase();
  const alias: Record<string, StakeholderRoleId> = {
    "product-manager": "pm",
    product: "pm",
    operations: "ops",
    proc: "procurement",
  };
  return roleFromLabel(t) ?? alias[t] ?? null;
}

export function roleLabel(role: ReaderRole | null | undefined, otherText?: string): string {
  if (!role) return "Reader";
  if (role === "other") return otherText?.trim() || "Other";
  return ROLE_LABEL[role];
}

/** True when a page is tagged for the role (tags hold role labels; ids are accepted too). */
export function isRecommended(page: Pick<Page, "role_tags">, role: ReaderRole | null | undefined): boolean {
  if (!role || role === "other") return false;
  const label = ROLE_LABEL[role].toLowerCase();
  return page.role_tags.some((t) => {
    const x = t.toLowerCase();
    return x === label || x === role;
  });
}

export interface JourneyPage {
  page: Page;
  recommended: boolean;
  /** 1-based position in the original brochure. */
  originalNumber: number;
}

/**
 * Personalised page order: the opening page (lowest `order`) stays first so every reader
 * gets the same framing; pages tagged for the role follow, then everything else.
 * Relative order inside each group is preserved. No role → original order.
 */
export function orderPagesForRole(pages: Page[], role: ReaderRole | null | undefined): JourneyPage[] {
  const sorted = [...pages].sort((a, b) => a.order - b.order);
  const all = sorted.map((page, i) => ({ page, recommended: isRecommended(page, role), originalNumber: i + 1 }));
  if (!role || role === "other" || all.length < 2) return all;
  const [first, ...rest] = all as [JourneyPage, ...JourneyPage[]];
  return [first, ...rest.filter((p) => p.recommended), ...rest.filter((p) => !p.recommended)];
}

/** One line at the top of the journey: same facts, different emphasis. */
export const ROLE_INTRO: Record<ReaderRole, string> = {
  ceo: "Business impact, payback and delivery risk come first. Every figure is quoted from ZenoHosp’s proposal.",
  cfo: "Cost, what the price includes and the payment schedule come first. Every figure is quoted from ZenoHosp’s proposal.",
  cto: "Architecture, integrations and data handling come first. Every statement links back to the source.",
  pm: "Customer value, rollout and channel roadmap come first. Every statement links back to the source.",
  procurement: "Commercial terms, service levels and contractual commitments come first, worded as the source states them.",
  ops: "The implementation plan, SRM Hospitals’ effort and post-go-live support come first.",
  other: "You’re seeing the proposal in its original order. Select anything to ask about it.",
};

/** Starter questions in the chat, per role. */
export const ROLE_STARTERS: Record<ReaderRole, string[]> = {
  ceo: ["What payback can SRM Hospitals expect?", "How long until we are live?"],
  cfo: ["Does the price include implementation?", "What is the total Year-1 cost?"],
  cto: ["Where will SRM Hospitals’ data be stored?", "How does it integrate with our ticketing desk?"],
  pm: ["Which channels and languages are supported at launch?", "What results did the reference customer see?"],
  procurement: ["What is the contract term and notice period?", "What is the liability cap?"],
  ops: ["What does SRM Hospitals need to provide during implementation?", "What are the support response times?"],
  other: ["What does this proposal cover?", "How long is the implementation?"],
};
