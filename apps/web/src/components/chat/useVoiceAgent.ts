"use client";

import * as React from "react";
import type { ReaderBackend } from "@/lib/api";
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

/**
 * Mic -> /voice/transcribe -> chat -> /voice/speak -> audio.
 * `onTranscript` is called with the recognised text (the caller sends it through the normal chat).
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
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const urlRef = React.useRef<string | null>(null);
  /** Set when the next answer should be read aloud (the question was asked by voice). */
  const speakNext = React.useRef(false);
  const latest = React.useRef({ onTranscript, backend, sessionId, language, style, voiceReplies });
  React.useEffect(() => {
    latest.current = { onTranscript, backend, sessionId, language, style, voiceReplies };
  });

  const stopSpeaking = React.useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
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
      releaseMic();
      stopSpeaking();
    },
    [stopSpeaking],
  );

  const speak = React.useCallback(
    async (text: string) => {
      const { backend: b, sessionId: sid, language: lang, style: st } = latest.current;
      if (!b.speak || !sid) return;
      const speakable = toSpeakable(text);
      if (!speakable) return;
      stopSpeaking();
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
        setError(e instanceof Error ? e.message : "Could not play the voice reply");
      }
    },
    [stopSpeaking],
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

  const startRecording = async () => {
    setError(null);
    stopSpeaking(); // don't let the agent hear itself
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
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
          const text = res.text.trim();
          if (text) {
            speakNext.current = true;
            latest.current.onTranscript(text);
          } else setError("Didn't catch that — try again.");
        } catch (e) {
          setError(e instanceof Error ? e.message : "Speech recognition failed");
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
    if (micState === "recording") recorderRef.current?.stop();
    else if (micState === "idle") void startRecording();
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
  return { controls, onAnswerReady, available: !!backend.transcribe && !!backend.speak };
}
