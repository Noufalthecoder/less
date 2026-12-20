"use client";

/**
 * Simulated voice call in the reader chat: the reader's side (e.g. the CEO) asks the usual
 * questions aloud, the seller's voice agent answers each one from the proposal (the answer also
 * lands in the chat with its citations), then the agent asks the reader a question and listens.
 * Speech is the browser's own: on a Mac, the system voices (Rishi and Veena when installed).
 */
import { Headphones, Mic, PhoneOff } from "lucide-react";
import * as React from "react";
import { browserCanRecognise, recogniseOnce } from "@/lib/browser-speech";
import { loadVoices, pickCallVoices, speakLine } from "@/lib/mac-voices";
import { cn } from "@/lib/utils";

export interface CallQuestion {
  /** What the asker says aloud. */
  say: string;
  /** What goes into the chat (defaults to `say`). */
  send?: string;
}

type Speaker = "asker" | "agent";

export interface VoiceCall {
  active: boolean;
  speaker: Speaker | null;
  caption: string;
  listening: boolean;
  start: () => void;
  stop: () => void;
}

export function useVoiceCall({
  ask,
  questions,
  sellerName,
  askerLabel,
  pageTitle,
}: {
  /** Put a question into the chat and resolve with the finished answer. */
  ask: (q: string) => Promise<string>;
  questions: CallQuestion[];
  sellerName: string;
  askerLabel: string;
  pageTitle?: string;
}): VoiceCall {
  const [active, setActive] = React.useState(false);
  const [speaker, setSpeaker] = React.useState<Speaker | null>(null);
  const [caption, setCaption] = React.useState("");
  const [listening, setListening] = React.useState(false);
  const run = React.useRef(0);
  const rec = React.useRef<{ stop: () => void } | null>(null);
  const latest = React.useRef({ ask, questions, sellerName, askerLabel, pageTitle });
  React.useEffect(() => {
    latest.current = { ask, questions, sellerName, askerLabel, pageTitle };
  });

  const stop = React.useCallback(() => {
    run.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    rec.current?.stop();
    rec.current = null;
    setActive(false);
    setSpeaker(null);
    setListening(false);
  }, []);

  React.useEffect(() => () => stop(), [stop]);

  const start = React.useCallback(async () => {
    const id = ++run.current;
    const cancelled = () => run.current !== id;
    const { ask, questions, sellerName, askerLabel, pageTitle } = latest.current;
    setActive(true);
    setCaption("Connecting…");
    const voices = pickCallVoices(await loadVoices());
    // One voice only (no second English voice installed): tell the sides apart by pitch.
    const same = voices.asker === voices.agent;
    const say = async (who: Speaker, text: string) => {
      if (cancelled()) return;
      setSpeaker(who);
      setCaption(text);
      await speakLine(text, voices[who], { cancelled, rate: 1, pitch: same ? (who === "asker" ? 0.8 : 1.15) : 1 });
    };
    const answer = async (q: string) => {
      setSpeaker("agent");
      setCaption("Checking the proposal…");
      const a = await ask(q);
      await say("agent", a.trim() || "I couldn’t get an answer just now. Please try asking in the chat.");
    };

    await say("agent", `Hi, I’m ${sellerName}’s voice agent. I’ll take you through what a ${askerLabel} usually asks, and I’ll answer only from the proposal.`);
    for (const q of questions) {
      if (cancelled()) return;
      await say("asker", q.say);
      if (cancelled()) return;
      await answer(q.send ?? q.say);
    }
    if (cancelled()) return;
    await say("agent", `Now a question for you: what else would you like to know${pageTitle ? ` about ${pageTitle}` : ""}?`);
    if (cancelled()) return;
    let heard = "";
    if (browserCanRecognise()) {
      setSpeaker(null);
      setListening(true);
      setCaption("Listening… say your question");
      const r = recogniseOnce("en");
      rec.current = r;
      const timer = setTimeout(r.stop, 8000);
      heard = await r.done.catch(() => "");
      clearTimeout(timer);
      rec.current = null;
      setListening(false);
    }
    if (cancelled()) return;
    if (heard) {
      setSpeaker("asker");
      setCaption(heard);
      await answer(heard);
      await say("agent", `Anything the proposal doesn’t cover goes straight to ${sellerName}’s team. Thanks for your time.`);
    } else {
      await say("agent", `No problem. Type a question below whenever you like, and anything the proposal doesn’t cover goes straight to ${sellerName}’s team.`);
    }
    if (!cancelled()) stop();
  }, [stop]);

  return { active, speaker, caption, listening, start: () => void start(), stop };
}

function Bars({ on }: { on: boolean }) {
  return (
    <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn("w-[3px] origin-bottom rounded-full bg-current", on ? "animate-[voicebar_0.9s_ease-in-out_infinite]" : "h-1 opacity-40")}
          style={on ? { animationDelay: `${i * 0.12}s`, height: "100%" } : undefined}
        />
      ))}
    </span>
  );
}

/** The live call strip shown above the chat input while a call runs. */
export function VoiceCallBar({ call, askerLabel, sellerName }: { call: VoiceCall; askerLabel: string; sellerName: string }) {
  if (!call.active) return null;
  const who = call.listening ? "You" : call.speaker === "asker" ? askerLabel : `${sellerName} agent`;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2.5" role="status" aria-live="polite" data-testid="voice-call">
      <div className="flex -space-x-1.5 pt-0.5">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-full border-2 border-white bg-lx-ink text-[10px] font-semibold text-white transition-shadow",
            call.speaker === "asker" && "ring-2 ring-rose-400",
          )}
          title={askerLabel}
        >
          {askerLabel.slice(0, 3)}
        </span>
        <span
          className={cn("grid size-7 place-items-center rounded-full border-2 border-white bg-rose-500 text-white transition-shadow", call.speaker === "agent" && "ring-2 ring-rose-400")}
          title={`${sellerName} voice agent`}
        >
          <Headphones className="size-3.5" aria-hidden />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-rose-700">
          {call.listening ? <Mic className="size-3" aria-hidden /> : <Bars on={!!call.speaker} />}
          {call.listening ? "Listening" : `${who} speaking`}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-lx-ink">{call.caption}</p>
      </div>
      <button
        type="button"
        onClick={call.stop}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-rose-600 px-2.5 text-[11px] font-medium text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
      >
        <PhoneOff className="size-3" aria-hidden /> End call
      </button>
    </div>
  );
}
