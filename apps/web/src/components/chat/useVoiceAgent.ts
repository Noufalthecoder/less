"use client";

import * as React from "react";
import type { ReaderBackend } from "@/lib/api";
import { browserCanRecognise, browserCanSpeak, recogniseOnce, speakInBrowser, stopBrowserSpeech } from "@/lib/browser-speech";
import { toSpeakable, type VoiceStyle, voiceLanguage } from "@/lib/voice";

export type MicState = "idle" | "recording" | "transcribing";

export interface VoiceControls {
  micState: MicState;
  speaking: boolean;
  /** Speak every answer, not only those asked by voice. */
  voiceReplies: boolean;
  error: string | null;
  toggleMic: () => void;
  toggleVoiceReplies: () => void;
  stopSpeaking: () => void;
}

/** Which side does each half of the voice loop: the API (`server`) or the browser. */
interface VoiceRoute {
  stt: "server" | "browser" | "none";
  tts: "server" | "browser" | "none";
}

/**
 * Mic -> transcribe -> chat -> speak.
 * Uses the API's /voice/* when the server has speech configured (ML service or hosted speech
 * API, see GET /voice/status) and the browser's Web Speech API otherwise, so the voice agent
 * works with no extra setup. `onTranscript` gets the recognised text (the caller sends it
 * through the normal chat).
 */
export function useVoiceAgent({
  backend,
  sessionId,
  language,
  style,
  onTranscript,
}: {
  backend: ReaderBackend;
  sessionId: string | null;
  language: string;
  style: VoiceStyle;
  onTranscript: (text: string) => void;
}) {
  const [micState, setMicState] = React.useState<MicState>("idle");
  const [speaking, setSpeaking] = React.useState(false);
  const [voiceReplies, setVoiceReplies] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [route, setRoute] = React.useState<VoiceRoute>({ stt: "server", tts: "server" });
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const browserRecRef = React.useRef<{ stop: () => void } | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const urlRef = React.useRef<string | null>(null);
  /** Set when the next answer should be read aloud (the question was asked by voice). */
  const speakNext = React.useRef(false);
  const latest = React.useRef({ onTranscript, backend, sessionId, language, style, voiceReplies, route });
  React.useEffect(() => {
    latest.current = { onTranscript, backend, sessionId, language, style, voiceReplies, route };
  });

  // Decide server vs browser once per backend. Only backends that offer voice at all
  // (transcribe/speak) get it; the canned demo mock keeps the mic hidden.
  React.useEffect(() => {
    if (!backend.transcribe || !backend.speak) return;
    const pick = (server: boolean, browser: boolean) => (server ? "server" : browser ? "browser" : "none") as VoiceRoute["stt"];
    if (!backend.voiceStatus) return;
    let cancelled = false;
    backend
      .voiceStatus()
      .then((s) => !cancelled && setRoute({ stt: pick(s.stt, browserCanRecognise()), tts: pick(s.tts, browserCanSpeak()) }))
      .catch(() => !cancelled && setRoute({ stt: pick(false, browserCanRecognise()), tts: pick(false, browserCanSpeak()) }));
    return () => {
      cancelled = true;
    };
  }, [backend]);

  const stopSpeaking = React.useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    stopBrowserSpeech();
    setSpeaking(false);
  }, []);

  const releaseMic = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  React.useEffect(
    () => () => {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      browserRecRef.current?.stop();
      releaseMic();
      stopSpeaking();
    },
    [stopSpeaking],
  );

  const speakWithBrowser = React.useCallback(async (text: string) => {
    const { language: lang, style: st } = latest.current;
    setSpeaking(true);
    try {
      await speakInBrowser(text, voiceLanguage(lang), st);
    } finally {
      setSpeaking(false);
    }
  }, []);

  const speak = React.useCallback(
    async (text: string) => {
      const { backend: b, sessionId: sid, language: lang, style: st, route: r } = latest.current;
      const speakable = toSpeakable(text);
      if (!speakable) return;
      stopSpeaking();
      if (r.tts === "none") return;
      if (r.tts === "browser" || !b.speak || !sid) {
        if (browserCanSpeak()) await speakWithBrowser(speakable).catch(() => undefined);
        return;
      }
      try {
        setSpeaking(true);
        const blob = await b.speak({ session_id: sid, text: speakable, language: voiceLanguage(lang), style: st });
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = audio.onerror = () => stopSpeaking();
        await audio.play();
      } catch (e) {
        stopSpeaking();
        // Server speech failed (not configured / down): read it with the browser instead.
        if (browserCanSpeak()) {
          setRoute((prev) => ({ ...prev, tts: "browser" }));
          await speakWithBrowser(speakable).catch(() => undefined);
        } else setError(e instanceof Error ? e.message : "Could not play the voice reply");
      }
    },
    [speakWithBrowser, stopSpeaking],
  );

  /** Call when an answer finishes streaming. */
  const onAnswerReady = React.useCallback(
    (text: string) => {
      const should = speakNext.current || latest.current.voiceReplies;
      speakNext.current = false;
      if (should) void speak(text);
    },
    [speak],
  );

  const deliver = (text: string) => {
    if (text) {
      speakNext.current = true;
      latest.current.onTranscript(text);
    } else setError("Didn't catch that. Try again.");
  };

  const startBrowserRecognition = () => {
    const handle = recogniseOnce(voiceLanguage(latest.current.language));
    browserRecRef.current = handle;
    setMicState("recording");
    handle.done
      .then(deliver)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Speech recognition failed"))
      .finally(() => {
        browserRecRef.current = null;
        setMicState("idle");
      });
  };

  const startRecording = async () => {
    setError(null);
    stopSpeaking(); // don't let the agent hear itself
    const r = latest.current.route;
    if (r.stt === "browser") return startBrowserRecognition();
    if (r.stt === "none") return setError("Voice input isn't available in this browser.");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      if (browserCanRecognise()) return startBrowserRecognition();
      setError("This browser can't record audio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        const type = rec.mimeType || "audio/webm";
        releaseMic();
        const { backend: b, sessionId: sid, language: lang } = latest.current;
        if (!chunks.length || !b.transcribe || !sid) return setMicState("idle");
        setMicState("transcribing");
        try {
          const res = await b.transcribe(sid, new Blob(chunks, { type }), voiceLanguage(lang));
          deliver(res.text.trim());
        } catch (e) {
          if (browserCanRecognise()) {
            // Server STT is unavailable: switch to the browser and ask the reader to repeat.
            setRoute((prev) => ({ ...prev, stt: "browser" }));
            setError("Server speech is off; switched to your browser's voice input. Tap the mic and ask again.");
          } else setError(e instanceof Error ? e.message : "Speech recognition failed");
        } finally {
          setMicState("idle");
        }
      };
      recorderRef.current = rec;
      rec.start();
      setMicState("recording");
    } catch {
      releaseMic();
      setError("Microphone access was blocked.");
      setMicState("idle");
    }
  };

  const toggleMic = () => {
    if (micState === "recording") {
      if (browserRecRef.current) browserRecRef.current.stop();
      else recorderRef.current?.stop();
    } else if (micState === "idle") void startRecording();
  };

  const controls: VoiceControls = {
    micState,
    speaking,
    voiceReplies,
    error,
    toggleMic,
    toggleVoiceReplies: () => {
      setVoiceReplies((v) => !v);
      if (voiceReplies) stopSpeaking();
    },
    stopSpeaking,
  };
  return {
    controls,
    onAnswerReady,
    available: !!backend.transcribe && !!backend.speak && route.stt !== "none" && route.tts !== "none",
  };
}
