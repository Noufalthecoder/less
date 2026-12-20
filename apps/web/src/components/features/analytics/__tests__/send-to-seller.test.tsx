import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatPanel } from "@/components/chat/ChatPanel";
import type { ChatMessage } from "@/components/chat/useReaderChat";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useReaderActivity } from "@/components/reader/activity-store";
import { createSimRecorder } from "@/components/reader/sim-recorder";
import { BROCHURE_ID } from "@/lib/sim/constants";
import { useSimStore } from "@/lib/sim/store";

const notSpecified: ChatMessage = {
  localId: "m2",
  role: "assistant",
  text: "The document does not specify this.",
  question: "Is there a multi-year discount?",
  citations: [],
  status: "done",
  grounded: false,
  unsupported: true,
};

describe("send this question to the seller", () => {
  beforeEach(() =>
    act(() => {
      useSimStore.getState().resetDemo();
      useReaderActivity.getState().reset();
    }),
  );

  it("offers the hand-off when the source is silent and tells the reader it was shared", () => {
    const onShare = vi.fn();
    const { rerender } = render(
      <TooltipProvider>
        <ChatPanel
          messages={[notSpecified]}
          context={null}
          pending={false}
          onAsk={() => {}}
          onStop={() => {}}
          onRate={() => {}}
          onClearContext={() => {}}
          onShareWithSeller={onShare}
          sellerName="ZenoHosp"
        />
      </TooltipProvider>,
    );
    expect(screen.getByText("Not specified in the source")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Send this question to ZenoHosp’s team/ }));
    expect(onShare).toHaveBeenCalledWith("m2");

    rerender(
      <TooltipProvider>
        <ChatPanel
          messages={[{ ...notSpecified, sharedWithSeller: true }]}
          context={null}
          pending={false}
          onAsk={() => {}}
          onStop={() => {}}
          onRate={() => {}}
          onClearContext={() => {}}
          onShareWithSeller={onShare}
          sellerName="ZenoHosp"
        />
      </TooltipProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Shared with the seller/);
  });

  it("stores the question as unresolved and marks it shared", () => {
    const rec = createSimRecorder(2);
    const sessionId = rec.startSession({ role: "cfo", roleText: "CFO", priorities: ["Cost"], language: "en", device: "desktop", fallbackId: "ses_t" })!;
    const id = rec.question({
      sessionId,
      pageId: "pg_pricing",
      blockId: "blk_pr_table",
      role: "cfo",
      language: "en",
      text: "Is there a multi-year discount?",
      answer: "The document does not specify this.",
      citations: ["chk_07_01"],
      notSpecified: true,
    })!;
    act(() => rec.shareWithSeller(id));

    const q = useSimStore.getState().liveQuestions.find((x) => x.id === id);
    expect(q).toMatchObject({ unresolved: true, origin: "live", role: "cfo", brochureId: BROCHURE_ID, version: 2, pageId: "pg_pricing" });
    expect(useReaderActivity.getState().shared).toContain(id);
    expect(useSimStore.getState().liveQuestions).toHaveLength(1);
  });

  it("enriches the question the reader backend already recorded instead of duplicating it", () => {
    const rec = createSimRecorder(2);
    const recorded = useSimStore.getState().recordQuestion({
      sessionId: "ses_b", brochureId: BROCHURE_ID, version: 2, pageId: "pg_pricing", blockId: "blk_pr_table", role: "cfo",
      channel: "text", language: "en", text: "Does the price include implementation?", answer: "No, it is a one-time fee.",
      citations: [], feedback: null, unresolved: false,
    });
    const id = rec.question({
      sessionId: "ses_b", pageId: "pg_pricing", blockId: "blk_pr_table", role: "cfo", language: "en",
      text: "Does the price include implementation?", answer: "No, it is a one-time fee.", citations: ["chk_07_02"], notSpecified: false,
    });
    expect(id).toBe(recorded.id);
    expect(useSimStore.getState().liveQuestions).toHaveLength(1);
    expect(useSimStore.getState().liveQuestions[0]!.citations).toEqual(["chk_07_02"]);
  });
});
