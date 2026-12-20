import { describe, expect, it } from "vitest";

import { createSimReaderBackend, northwindShare } from "./reader-fixture";
import { summarisePage } from "./summarise";

describe("summarisePage", () => {
  it("gives three grounded points for the overview page", () => {
    const page = northwindShare.brochure.pages[0]!;
    const s = summarisePage(page);
    const bullets = s.text.split("\n").filter((l) => l.startsWith("• "));
    expect(bullets).toHaveLength(3);
    expect(s.text).toMatch(/38,000/);
    expect(s.chunkIds.length).toBeGreaterThan(0);
  });

  it("answers the Summarise chip instead of saying the proposal doesn't say", async () => {
    const backend = createSimReaderBackend({ tokenDelayMs: 0 });
    const page = northwindShare.brochure.pages[0]!;
    const { session_id } = await backend.createSession({ role: "CEO", language: "en" } as never);
    let text = "";
    let done: { grounded: boolean; unsupported: boolean } | null = null;
    let cited = 0;
    for await (const ev of backend.chat({ session_id, page_id: page.id, question: "Summarise this page in 3 short bullet points, one line each.", language: "en" } as never)) {
      if (ev.event === "token") text += ev.data.text;
      if (ev.event === "citations") cited = ev.data.items.length;
      if (ev.event === "done") done = ev.data;
    }
    expect(text).not.toMatch(/doesn't say/);
    expect(text).toMatch(/^.+, in 3 points:\n• /);
    expect(cited).toBeGreaterThan(0);
    expect(done).toEqual({ grounded: true, unsupported: false });
  });
});
