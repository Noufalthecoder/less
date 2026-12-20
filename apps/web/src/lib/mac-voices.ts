/**
 * Two distinct voices for the simulated voice call, preferring the voices that ship with macOS
 * (Rishi and Veena speak Indian English; Daniel, Samantha and others are the fallbacks).
 * Works with whatever the browser has elsewhere: any two English voices, or one voice at two pitches.
 */

/** The reader's side of the call (asks the questions). */
const ASKER = ["Rishi", "Daniel", "Aaron", "Arthur", "Alex", "Fred", "Tom", "Oliver"];
/** The seller's voice agent (answers). */
const AGENT = ["Veena", "Isha", "Samantha", "Karen", "Moira", "Tessa", "Serena", "Kate", "Victoria"];

export interface CallVoices {
  asker: SpeechSynthesisVoice | null;
  agent: SpeechSynthesisVoice | null;
}

const byName = (voices: SpeechSynthesisVoice[], names: string[], not?: SpeechSynthesisVoice | null) => {
  for (const n of names) {
    const v = voices.find((x) => x !== not && (x.name === n || x.name.startsWith(`${n} `)) && x.lang.startsWith("en"));
    if (v) return v;
  }
  return null;
};

const english = (voices: SpeechSynthesisVoice[], not?: SpeechSynthesisVoice | null) =>
  voices.find((v) => v !== not && v.lang === "en-IN" && v.localService) ??
  voices.find((v) => v !== not && v.lang.startsWith("en") && v.localService) ??
  voices.find((v) => v !== not && v.lang.startsWith("en")) ??
  null;

export function pickCallVoices(voices: SpeechSynthesisVoice[]): CallVoices {
  const agent = byName(voices, AGENT) ?? english(voices);
  const asker = byName(voices, ASKER, agent) ?? english(voices, agent);
  return { asker, agent };
}

/** The installed voices; waits briefly for them to load (Chrome fills the list asynchronously). */
export function loadVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener("voiceschanged", done);
      resolve(synth.getVoices());
    };
    synth.addEventListener("voiceschanged", done);
    setTimeout(done, timeoutMs);
  });
}

/** Text as it should be spoken: no bullets, symbols read as words. */
export function speakable(text: string): string {
  return text
    .replace(/^\s*[•\-*]\s*/gm, "")
    .replace(/([:.!?;])\s*\n+/g, "$1 ")
    .replace(/\n+/g, ". ")
    .replace(/₹\s?/g, "rupees ")
    .replace(/ · /g, ", ")
    .replace(/→/g, " then ")
    .replace(/×/g, " by ")
    .replace(/\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Speak one line with a voice. Resolves when it ends, errors, is cancelled, or after a
 * length-based timeout (some browsers never fire `end` when no voice is available).
 * Long text is spoken sentence by sentence (Chrome cuts off utterances after ~15 s).
 */
export async function speakLine(text: string, voice: SpeechSynthesisVoice | null, opts: { pitch?: number; rate?: number; cancelled: () => boolean }): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const sentences = speakable(text).split(/(?<=[.!?])\s+/).filter(Boolean);
  for (const s of sentences) {
    if (opts.cancelled()) return;
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(s);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else u.lang = "en-IN";
      u.pitch = opts.pitch ?? 1;
      u.rate = opts.rate ?? 1;
      const timer = setTimeout(resolve, 2500 + s.split(/\s+/).length * 550);
      const finish = () => {
        clearTimeout(timer);
        resolve();
      };
      u.onend = finish;
      u.onerror = finish;
      synth.speak(u);
    });
  }
}
