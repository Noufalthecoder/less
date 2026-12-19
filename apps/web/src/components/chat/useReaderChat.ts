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
  messageId?: string;
  citations: Citation[];
  status: "streaming" | "done" | "error";
  grounded?: boolean;
  unsupported?: boolean;
  error?: string;
  feedback?: FeedbackRating;
}

let localSeq = 0;
const nextId = () => `m${++localSeq}`;

export function useReaderChat({
  backend,
  sessionId,
  language,
}: {
  backend: ReaderBackend;
  sessionId: string | null;
  language: string;
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = React.useState<string | undefined>();
  const [pending, setPending] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => abortRef.current?.abort(), []);

  const patch = (localId: string, fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((ms) => ms.map((m) => (m.localId === localId ? fn(m) : m)));

  const ask = React.useCallback(
    async (question: string, context: ChatContext) => {
      const q = question.trim();
      if (!q || !sessionId || pending) return;
      const userMsg: ChatMessage = { localId: nextId(), role: "user", text: q, context, citations: [], status: "done" };
      const botId = nextId();
      setMessages((ms) => [...ms, userMsg, { localId: botId, role: "assistant", text: "", citations: [], status: "streaming" }]);
      setPending(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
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
              patch(botId, (m) => ({ ...m, messageId: ev.data.message_id }));
              break;
            case "token":
              patch(botId, (m) => ({ ...m, text: m.text + ev.data.text }));
              break;
            case "citations":
              patch(botId, (m) => ({ ...m, citations: ev.data.items }));
              break;
            case "done":
              finished = true;
              patch(botId, (m) => ({
                ...m,
                status: "done",
                grounded: ev.data.grounded,
                unsupported: ev.data.unsupported,
              }));
              break;
            case "error":
              finished = true;
              patch(botId, (m) => ({ ...m, status: "error", error: ev.data.message }));
              break;
          }
        }
        if (!finished) patch(botId, (m) => ({ ...m, status: "done" }));
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          patch(botId, (m) => ({ ...m, status: "done" }));
        } else {
          patch(botId, (m) => ({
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
      if (!msg?.messageId || !sessionId) return;
      const previous = msg.feedback;
      patch(localId, (m) => ({ ...m, feedback: rating }));
      try {
        await backend.feedback({ session_id: sessionId, message_id: msg.messageId, rating });
      } catch {
        patch(localId, (m) => ({ ...m, feedback: previous }));
      }
    },
    [backend, messages, sessionId],
  );

  return { messages, conversationId, pending, ask, stop, rate };
}
