"use client";

import * as React from "react";
import { type RewriteChecks, streamRewrite } from "@/lib/api";
import { localChecks, offlineRewrite } from "./lib/rewrite";

export type RewriteState =
  | { status: "idle" }
  | { status: "streaming"; text: string; offline: boolean }
  | { status: "done"; text: string; checks: RewriteChecks; offline: boolean; ms: number }
  | { status: "error"; message: string };

export interface RunRewriteArgs {
  text: string;
  instruction: string;
  role?: string;
  /** Reviewed rewrite to use for the offline sample (e.g. from a Furrow AI finding). */
  offlineSuggestion?: string;
}

const OFFLINE_TOKEN_MS = 28;

/** Streams a rewrite from POST /rewrite; falls back to a labelled offline sample if the API is unreachable. */
export function useRewrite() {
  const [state, setState] = React.useState<RewriteState>({ status: "idle" });
  const abortRef = React.useRef<AbortController | null>(null);
  const timerRef = React.useRef<number | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  React.useEffect(
    () => () => {
      abortRef.current?.abort();
      stopTimer();
    },
    [],
  );

  const runOffline = React.useCallback((args: RunRewriteArgs, started: number) => {
    const full = offlineRewrite(args.text, args.instruction, args.offlineSuggestion);
    const words = full.split(/(\s+)/);
    let i = 0;
    setState({ status: "streaming", text: "", offline: true });
    stopTimer();
    timerRef.current = window.setInterval(() => {
      i = Math.min(words.length, i + 2);
      const text = words.slice(0, i).join("");
      if (i >= words.length) {
        stopTimer();
        setState({ status: "done", text: full, checks: localChecks(args.text, full), offline: true, ms: Date.now() - started });
      } else setState({ status: "streaming", text, offline: true });
    }, OFFLINE_TOKEN_MS);
  }, []);

  const run = React.useCallback(
    async (args: RunRewriteArgs) => {
      abortRef.current?.abort();
      stopTimer();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const started = Date.now();
      let text = "";
      setState({ status: "streaming", text, offline: false });
      try {
        for await (const ev of streamRewrite({ text: args.text, instruction: args.instruction, role: args.role }, ctrl.signal)) {
          if (ctrl.signal.aborted) return;
          if (ev.event === "token") {
            text += ev.data.text;
            setState({ status: "streaming", text, offline: false });
          } else if (ev.event === "done") {
            // Belt and braces: merge the client-side check with the server's verdict.
            setState({ status: "done", text: ev.data.text, checks: ev.data.checks, offline: false, ms: Date.now() - started });
            return;
          } else if (ev.event === "error") {
            if (/unavailable|model error/i.test(ev.data.message)) return runOffline(args, started);
            setState({ status: "error", message: ev.data.message });
            return;
          }
        }
        if (!ctrl.signal.aborted) setState({ status: "error", message: "The stream ended before the rewrite finished." });
      } catch (e) {
        if (ctrl.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
        // Network failure / API down → clearly-labelled offline sample.
        runOffline(args, started);
      }
    },
    [runOffline],
  );

  const stop = React.useCallback(() => {
    abortRef.current?.abort();
    stopTimer();
    setState({ status: "idle" });
  }, []);

  const reset = stop;

  return { state, run, stop, reset };
}
