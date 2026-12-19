import { act } from "@testing-library/react";
import { BROCHURE_ID, PUBLISH_SETTINGS, REWRITE_PROPOSALS } from "./seed";
import { allVersions, initialSimData, useSimStore } from "./store";

const s = () => useSimStore.getState();

describe("sim store", () => {
  beforeEach(() => act(() => s().resetDemo()));

  it("starts from the seed", () => {
    expect(s().publish[BROCHURE_ID]).toEqual(PUBLISH_SETTINGS);
    expect(allVersions(s(), BROCHURE_ID).map((v) => [v.version, v.status])).toEqual([
      [1, "superseded"],
      [2, "published"],
    ]);
  });

  it("drafts, saves and publishes a new version", () => {
    act(() => {
      s().ensureDraft(BROCHURE_ID);
      const page = s().drafts[BROCHURE_ID]!.pages[0]!;
      s().updateDraftPage(BROCHURE_ID, { ...page, title: "Summary" }, "Renamed Overview");
    });
    let n: number | null = null;
    act(() => {
      n = s().saveVersion(BROCHURE_ID);
    });
    expect(n).toBe(3);
    expect(s().drafts[BROCHURE_ID]).toBeUndefined();
    act(() => s().publishVersion(BROCHURE_ID, 3));
    const versions = allVersions(s(), BROCHURE_ID);
    expect(versions.find((v) => v.version === 3)?.status).toBe("published");
    expect(versions.find((v) => v.version === 2)?.status).toBe("superseded");
    expect(versions.find((v) => v.version === 3)?.changeSummary).toContain("Renamed Overview");
  });

  it("applies a rewrite into the draft and resolves its finding", () => {
    const rw = REWRITE_PROPOSALS.find((r) => r.findingId)!;
    act(() => s().applyRewrite(rw.id));
    expect(s().rewriteStatus[rw.id]).toBe("applied");
    expect(s().findingStatus[rw.findingId!]).toBe("resolved");
    const block = s().drafts[BROCHURE_ID]!.pages.find((p) => p.id === rw.pageId)!.blocks.find((b) => b.id === rw.blockId);
    expect(block).toEqual(rw.after);
  });

  it("records live questions and feedback", () => {
    let id = "";
    act(() => {
      id = s().recordQuestion({
        sessionId: "x", brochureId: BROCHURE_ID, version: 2, pageId: "pg_pricing", blockId: null, role: "cfo",
        channel: "text", language: "en", text: "q", answer: "a", citations: [], feedback: null, unresolved: false,
      }).id;
    });
    act(() => s().setQuestionFeedback(id, "unclear"));
    expect(s().liveQuestions[0]).toMatchObject({ origin: "live", feedback: "unclear", unresolved: true });
    act(() => s().setQuestionFeedback("q_v1_03", "not_helpful"));
    expect(s().feedbackOverrides.q_v1_03?.feedback).toBe("not_helpful");
  });

  it("resetDemo restores the seed but keeps tour state", () => {
    act(() => {
      s().addUpload({ filename: "a.pdf", mimeType: "application/pdf", sizeBytes: 10 });
      s().connect("paperflite");
      s().startTour(3);
      s().resetDemo();
    });
    const { tour, ...rest } = initialSimData();
    expect(s().uploads).toEqual(rest.uploads);
    expect(s().connections).toEqual({});
    expect(s().tour.step).toBe(3);
    expect(tour.active).toBe(false);
  });
});
