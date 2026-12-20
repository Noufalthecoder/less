import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useVoiceCall } from "./VoiceCall";

const spoken: string[] = [];

beforeEach(() => {
  spoken.length = 0;
  class Utterance {
    text: string;
    voice: unknown = null;
    lang = "";
    pitch = 1;
    rate = 1;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(t: string) {
      this.text = t;
    }
  }
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      getVoices: () => [{ name: "Veena", lang: "en-IN", localService: true }, { name: "Rishi", lang: "en-IN", localService: true }],
      speak: (u: Utterance) => {
        spoken.push(u.text);
        setTimeout(() => u.onend?.(), 0);
      },
      cancel: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useVoiceCall", () => {
  it("asks each question aloud, answers it from the chat, then asks the reader", async () => {
    const asked: string[] = [];
    const ask = vi.fn(async (q: string) => {
      asked.push(q);
      return `Answer to ${q}`;
    });
    const { result } = renderHook(() =>
      useVoiceCall({ ask, questions: [{ say: "What payback can we expect?" }, { say: "Can you summarise this page?", send: "SUMMARISE" }], sellerName: "ZenoHosp", askerLabel: "CEO", pageTitle: "Overview" }),
    );
    act(() => result.current.start());
    await waitFor(() => expect(result.current.active).toBe(false), { timeout: 4000 });
    expect(asked).toEqual(["What payback can we expect?", "SUMMARISE"]);
    expect(spoken.join(" ")).toMatch(/ZenoHosp’s voice agent/);
    expect(spoken).toContain("What payback can we expect?");
    expect(spoken).toContain("Answer to SUMMARISE");
    expect(spoken.join(" ")).toMatch(/what else would you like to know about Overview\?/);
  });

  it("stops at once when the call is ended", async () => {
    const ask = vi.fn(async () => "x");
    const { result } = renderHook(() => useVoiceCall({ ask, questions: [{ say: "Q1" }], sellerName: "ZenoHosp", askerLabel: "CEO" }));
    act(() => result.current.start());
    await waitFor(() => expect(result.current.active).toBe(true));
    act(() => result.current.stop());
    expect(result.current.active).toBe(false);
    await new Promise((r) => setTimeout(r, 50));
    expect(ask).not.toHaveBeenCalled();
  });
});
