import { describe, expect, it } from "vitest";

import { pickCallVoices, speakable } from "./mac-voices";

const v = (name: string, lang = "en-US", localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

describe("call voices", () => {
  it("prefers the Mac's Indian English voices for the two sides", () => {
    const voices = [v("Albert"), v("Samantha"), v("Rishi", "en-IN"), v("Veena", "en-IN"), v("Daniel", "en-GB")];
    const { asker, agent } = pickCallVoices(voices);
    expect(agent?.name).toBe("Veena");
    expect(asker?.name).toBe("Rishi");
  });

  it("falls back to two different English voices", () => {
    const { asker, agent } = pickCallVoices([v("Google UK English Male", "en-GB", false), v("Albert"), v("Thomas", "fr-FR")]);
    expect(agent?.name).toBe("Albert");
    expect(asker?.name).toBe("Google UK English Male");
  });

  it("reads bullets and symbols as speech", () => {
    expect(speakable("Overview, in 2 points:\n• 38,000 tickets · 35% deflection.\n• ₹12 lakh a year.")).toBe("Overview, in 2 points: 38,000 tickets, 35% deflection. rupees 12 lakh a year.");
  });
});
