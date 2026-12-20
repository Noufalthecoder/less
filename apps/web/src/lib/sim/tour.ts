/**
 * Pitch tour steps (the blueprint loop). Each `route` must exist as an App Router page
 * (enforced by tour.test.ts). Query strings are allowed and passed to the page.
 */
import { BROCHURE_ID, DOC_ID, SHARE_PATH } from "./constants";

export interface TourStep {
  id: string;
  title: string;
  route: string;
  talkingPoint: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "bring-content",
    title: "Bring content in",
    route: "/app",
    talkingPoint:
      "Start where the content already lives: upload a PDF, or connect a content library, Drive or CRM. Here the seller's 12-page proposal for SRM Hospitals is already in.",
  },
  {
    id: "intelligence",
    title: "Document understanding",
    route: `/app/documents/${DOC_ID}`,
    talkingPoint:
      "LESS. reads the proposal once: pages, sections and every exact figure, each one traceable to its passage. Nothing generated later can drift from these numbers without being flagged.",
  },
  {
    id: "source-friction",
    title: "Furrow AI analysis",
    route: `/app/documents/${DOC_ID}/furrow`,
    talkingPoint:
      "Before anyone reads it, Furrow AI flags where readers will stall: 'standard usage' is undefined, ROI has no model, and the timeline says 8 weeks in one place and 10 in another. The readiness chart shows what each of six stakeholders still can't find — a gap isn't a falsehood; it's a question waiting to happen.",
  },
  {
    id: "studio",
    title: "Generate & edit in Studio",
    route: `/app/brochures/${BROCHURE_ID}/studio`,
    talkingPoint:
      "One click turns the source into an interactive brochure. Every block keeps a link to its source passage, and pricing and terms are locked so nobody edits a number by accident.",
  },
  {
    id: "prompt-edit",
    title: "Prompt edit with fact check",
    route: `/app/brochures/${BROCHURE_ID}/studio?finding=fr_jargon_arch`,
    talkingPoint:
      "Select a block and ask in plain language — 'add short definitions for the technical terms'. LESS. shows the change and checks every number, currency, date and commitment before you approve it.",
  },
  {
    id: "publish",
    title: "Publish one link",
    route: `/app/brochures/${BROCHURE_ID}/publish`,
    talkingPoint:
      "One live link, with entry paths for each role, expiry and access controls. Update the content later and the link stays the same.",
  },
  {
    id: "reader",
    title: "Reader: personalised, click-to-ask",
    route: SHARE_PATH,
    talkingPoint:
      "This is what SRM Hospitals' CFO sees. Pick a role, get a journey in that order, and click any block to ask about it. Answers come only from the proposal, with citations — and when the proposal doesn't say, it says so.",
  },
  {
    id: "analytics",
    title: "Analytics & reader friction",
    route: `/app/brochures/${BROCHURE_ID}/analytics`,
    talkingPoint:
      "Back on the seller side: where readers spent time, what they asked, what stayed unresolved. Pricing drew six questions in v1 and four were unresolved. These are signals, not proof of confusion — all clearly labelled.",
  },
  {
    id: "collective",
    title: "Collective intelligence → v2",
    route: `/app/brochures/${BROCHURE_ID}/collective`,
    talkingPoint:
      "Across six stakeholders: shared priorities, conflicts and unmet requirements, with recommended fixes. The author added a payback model, defined usage and stated data residency — v2 went out on the same link, and unresolved pricing questions dropped.",
  },
];
