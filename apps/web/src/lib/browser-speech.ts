/**
 * The browser's own speech (Web Speech API), used by the voice agent when the API has no
 * server STT/TTS configured. Recognition exists in Chrome/Edge/Safari; synthesis everywhere.
 */
import type { VoiceStyle } from "./voice";

type Lang = "en" | "ml" | "ta" | "hi";

const BCP47: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", ml: "ml-IN" };

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface RecognitionErrorEvent {
  error: string;
}
export interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => BrowserRecognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const browserCanRecognise = () => recognitionCtor() !== null;
export const browserCanSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/**
 * Listen once. Resolves with the transcript ("" when nothing was heard). Call `stop()` on the
 * returned handle to finish early (the tap-to-send mic button).
 */
export function recogniseOnce(language: Lang): { done: Promise<string>; stop: () => void } {
  const Ctor = recognitionCtor();
  if (!Ctor) return { done: Promise.reject(new Error("This browser has no speech recognition.")), stop: () => {} };
  const rec = new Ctor();
  rec.lang = BCP47[language];
  rec.continuous = true;
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  const parts: string[] = [];
  const done = new Promise<string>((resolve, reject) => {
    rec.onresult = (e) => {
      parts.length = 0;
      for (let i = 0; i < e.results.length; i++) parts.push(e.results[i]![0]?.transcript ?? "");
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      reject(new Error(e.error === "not-allowed" ? "Microphone access was blocked." : `Speech recognition failed (${e.error})`));
    };
    rec.onend = () => resolve(parts.join(" ").trim());
  });
  rec.start();
  return { done, stop: () => rec.stop() };
}

const RATE: Record<VoiceStyle, number> = { professional: 1, conversational: 1.05, technical: 0.95 };

/** Speak with the closest installed voice for the language. Resolves when playback ends. */
export function speakInBrowser(text: string, language: Lang, style: VoiceStyle): Promise<void> {
  if (!browserCanSpeak()) return Promise.reject(new Error("This browser can't speak."));
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const tag = BCP47[language];
  u.lang = tag;
  u.rate = RATE[style];
  const voices = synth.getVoices();
  u.voice =
    voices.find((v) => v.lang === tag) ?? voices.find((v) => v.lang.startsWith(language)) ?? voices.find((v) => v.default) ?? null;
  return new Promise((resolve) => {
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

export function stopBrowserSpeech() {
  if (browserCanSpeak()) window.speechSynthesis.cancel();
}
