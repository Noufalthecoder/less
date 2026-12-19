"use client";

import * as React from "react";
import type { ReaderBackend } from "@/lib/api";
import type { Citation, FeedbackRating } from "@/lib/types";

export interface ChatContext {
  pageId: string;
  pageTitle: string;
  blockId?: string;
  blockLabel?: string;
  selectedText?: string;
}

export interface ChatMessage {
  localId: string;
  role: "user" | "assistant";
  text: string;
  context?: ChatContext;
  /** Assistant messages: the question this message answers. */
  question?: string;
  messageId?: string;
  citations: Citation[];
  status: "streaming" | "done" | "error";
  grounded?: boolean;
  unsupported?: boolean;
  error?: string;
  feedback?: FeedbackRating;
  /** The reader chose to share this unanswered question with the seller. */
  sharedWithSeller?: boolean;
}

export interface ChatCallbacks {
  /** An answer finished streaming (successfully). */
  onAnswered?: (answer: ChatMessage, question: string, context: ChatContext) => void;
  /** The reader rated an answer. */
  onRated?: (answer: ChatMessage, rating: FeedbackRating) => void;
}

let localSeq = 0;
const nextId = () => `m${++localSeq}`;

export function useReaderChat({
  backend,
  sessionId,
  language,
  onAnswered,
  onRated,
}: {
  backend: ReaderBackend;
  sessionId: string | null;
  language: string;
} & ChatCallbacks) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = React.useState<string | undefined>();
  const [pending, setPending] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const cbRef = React.useRef<ChatCallbacks>({ onAnswered, onRated });
  React.useEffect(() => {
    cbRef.current = { onAnswered, onRated };
  });

  React.useEffect(() => () => abortRef.current?.abort(), []);

  const patch = (localId: string, fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((ms) => ms.map((m) => (m.localId === localId ? fn(m) : m)));

  const ask = React.useCallback(
    async (question: string, context: ChatContext) => {
      const q = question.trim();
      if (!q || !sessionId || pending) return;
      const userMsg: ChatMessage = { localId: nextId(), role: "user", text: q, context, citations: [], status: "done" };
      const botId = nextId();
      setMessages((ms) => [
        ...ms,
        userMsg,
        { localId: botId, role: "assistant", text: "", question: q, context, citations: [], status: "streaming" },
      ]);
      setPending(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      // Local accumulator so the completion callback sees the final message without waiting for a render.
      let acc: ChatMessage = { localId: botId, role: "assistant", text: "", question: q, context, citations: [], status: "streaming" };
      const update = (fn: (m: ChatMessage) => ChatMessage) => {
        acc = fn(acc);
        patch(botId, fn);
      };
      try {
        const stream = backend.chat(
          {
            session_id: sessionId,
            conversation_id: conversationId,
            page_id: context.pageId,
            block_id: context.blockId,
            selected_text: context.selectedText,
            question: q,
            language,
          },
          ctrl.signal,
        );
        let finished = false;
        for await (const ev of stream) {
          switch (ev.event) {
            case "meta":
              setConversationId(ev.data.conversation_id);
              update((m) => ({ ...m, messageId: ev.data.message_id }));
              break;
            case "token":
              update((m) => ({ ...m, text: m.text + ev.data.text }));
              break;
            case "citations":
              update((m) => ({ ...m, citations: ev.data.items }));
              break;
            case "done":
              finished = true;
              update((m) => ({ ...m, status: "done", grounded: ev.data.grounded, unsupported: ev.data.unsupported }));
              break;
            case "error":
              finished = true;
              update((m) => ({ ...m, status: "error", error: ev.data.message }));
              break;
          }
        }
        if (!finished) update((m) => ({ ...m, status: "done" }));
        if (acc.status === "done" && acc.text.trim()) cbRef.current.onAnswered?.(acc, q, context);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          update((m) => ({ ...m, status: "done" }));
        } else {
          update((m) => ({
            ...m,
            status: "error",
            error: err instanceof Error ? err.message : "Something went wrong",
          }));
        }
      } finally {
        setPending(false);
        abortRef.current = null;
      }
    },
    [backend, conversationId, language, pending, sessionId],
  );

  const stop = React.useCallback(() => abortRef.current?.abort(), []);

  const rate = React.useCallback(
    async (localId: string, rating: FeedbackRating) => {
      const msg = messages.find((m) => m.localId === localId);
      if (!msg || !sessionId) return;
      const previous = msg.feedback;
      patch(localId, (m) => ({ ...m, feedback: rating }));
      cbRef.current.onRated?.({ ...msg, feedback: rating }, rating);
      if (!msg.messageId) return;
      try {
        await backend.feedback({ session_id: sessionId, message_id: msg.messageId, rating });
      } catch {
        patch(localId, (m) => ({ ...m, feedback: previous }));
      }
    },
    [backend, messages, sessionId],
  );

  const markShared = React.useCallback((localId: string) => {
    patch(localId, (m) => ({ ...m, sharedWithSeller: true }));
  }, []);

  return { messages, conversationId, pending, ask, stop, rate, markShared };
}
