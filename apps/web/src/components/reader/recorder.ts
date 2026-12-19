import type { FrictionSignal, StakeholderRoleId } from "@/lib/sim/types";
import type { FeedbackRating } from "@/lib/types";
import type { ReaderRole } from "./personalize";

/**
 * What the reader reports to analytics. The simulation implements it with the sim store
 * (see ./sim-recorder) so the author's Analytics page updates live during the demo.
 * Every method is fire-and-forget; implementations must never throw into the reader.
 */
export interface ReaderRecorder {
  startSession(s: {
    role: ReaderRole | null;
    roleText: string;
    priorities: string[];
    language: string;
    device: "desktop" | "mobile";
    fallbackId: string;
  }): string | undefined;
  pageView(sessionId: string, pageId: string): void;
  /** Active seconds on a page (paused after 30 s without input or when the tab is hidden). */
  dwell(sessionId: string, pageId: string, seconds: number): void;
  signal(sessionId: string, pageId: string, kind: FrictionSignal["kind"]): void;
  explanationOpened(sessionId: string, pageId: string, blockId: string): void;
  question(q: {
    sessionId: string;
    pageId: string;
    blockId: string | null;
    role: ReaderRole | null;
    language: string;
    text: string;
    answer: string;
    citations: string[];
    notSpecified: boolean;
  }): string | undefined;
  feedback(questionId: string, rating: FeedbackRating): void;
  /** The reader explicitly chose to send an unanswered question to the seller. */
  shareWithSeller(questionId: string): void;
}

export const asStakeholderRole = (r: ReaderRole | null): StakeholderRoleId | null => (r && r !== "other" ? r : null);
