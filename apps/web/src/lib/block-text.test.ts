import { describe, expect, it } from "vitest";
import { demoBrochure } from "./fixtures/demo-brochure";
import { groundingText } from "./fixtures/live-backend";
import { pagePlainText } from "./block-text";

describe("groundingText", () => {
  const page = demoBrochure.pages[0]!;
  const block = page.blocks[0]!;

  it("uses the whole page when nothing is selected", () => {
    const t = groundingText(demoBrochure, { session_id: "s", page_id: page.id, question: "q", language: "en" });
    expect(t).toBe(pagePlainText(page));
    expect(t.length).toBeGreaterThan(0);
  });

  it("uses the selected block's text when a block is chosen", () => {
    const t = groundingText(demoBrochure, {
      session_id: "s",
      page_id: page.id,
      block_id: block.id,
      question: "q",
      language: "en",
    });
    expect(t.length).toBeGreaterThan(0);
    expect(t.length).toBeLessThanOrEqual(pagePlainText(page).length);
  });
});
