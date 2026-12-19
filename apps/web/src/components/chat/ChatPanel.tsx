"use client";

import {
  FileText,
  HelpCircle,
  Loader2,
  Mic,
  PanelLeftClose,
  Paperclip,
  SendHorizontal,
  Square,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Citation, FeedbackRating } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ChatContext, ChatMessage } from "./useReaderChat";

export interface ChatPanelProps {
  messages: ChatMessage[];
  context: ChatContext | null;
  pending: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onAsk: (question: string) => void;
  onStop: () => void;
  onRate: (localId: string, rating: FeedbackRating) => void;
  onClearContext: () => void;
  onClose?: () => void;
  inputRef?: React.Ref<HTMLTextAreaElement>;
  className?: string;
}

export function ContextChip({ context, onClear }: { context: ChatContext; onClear?: () => void }) {
  const label = context.selectedText
    ? `“${context.selectedText}”`
    : (context.blockLabel ?? `Page: ${context.pageTitle}`);
  return (
    <div className="flex items-start gap-2 rounded-md border bg-muted/50 px-2.5 py-1.5 text-xs" aria-label="Attached context">
      <Paperclip className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground">{context.pageTitle}</p>
        <p className="line-clamp-2 font-medium">{label}</p>
      </div>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Remove attached context"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

function CitationList({ items }: { items: Citation[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Sources</p>
      <ol className="space-y-2">
        {items.map((c, i) => (
          <li key={c.chunk_id} className="rounded-md border bg-background p-2 text-xs">
            <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
              <FileText className="size-3.5" aria-hidden />
              <span>
                [{i + 1}] {c.section ?? "Source"}
                {c.page_number != null && ` · p. ${c.page_number}`}
              </span>
            </div>
            <blockquote className="border-l-2 border-brand/50 pl-2 leading-5">{c.quote}</blockquote>
          </li>
        ))}
      </ol>
    </div>
  );
}

const FEEDBACK: { rating: FeedbackRating; label: string; icon: typeof ThumbsUp }[] = [
  { rating: "helpful", label: "Helpful", icon: ThumbsUp },
  { rating: "not_helpful", label: "Not helpful", icon: ThumbsDown },
  { rating: "unclear", label: "Still unclear", icon: HelpCircle },
];

function AssistantMessage({ msg, onRate }: { msg: ChatMessage; onRate: ChatPanelProps["onRate"] }) {
  return (
    <div className="rounded-lg bg-muted/60 p-3 text-sm">
      {msg.status === "streaming" && !msg.text ? (
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Looking through the source…
        </span>
      ) : (
        <p className="whitespace-pre-wrap leading-6">
          {msg.text}
          {msg.status === "streaming" && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-foreground/60 align-middle" aria-hidden />}
        </p>
      )}
      {msg.status === "error" && (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {msg.error ?? "The answer could not be completed."}
        </p>
      )}
      {msg.status === "done" && msg.unsupported && (
        <Badge variant="warning" className="mt-2">
          Not covered by the source
        </Badge>
      )}
      <CitationList items={msg.citations} />
      {msg.status === "done" && msg.messageId && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Rate this answer">
          {FEEDBACK.map(({ rating, label, icon: Icon }) => (
            <Button
              key={rating}
              size="sm"
              variant={msg.feedback === rating ? "secondary" : "ghost"}
              className={cn("h-7 px-2 text-xs", msg.feedback === rating && "ring-1 ring-border")}
              aria-pressed={msg.feedback === rating}
              onClick={() => onRate(msg.localId, rating)}
            >
              <Icon aria-hidden /> {label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChatPanel({
  messages,
  context,
  pending,
  disabled,
  disabledReason,
  onAsk,
  onStop,
  onRate,
  onClearContext,
  onClose,
  inputRef,
  className,
}: ChatPanelProps) {
  const [draft, setDraft] = React.useState("");
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim() || pending || disabled) return;
    onAsk(draft);
    setDraft("");
  };

  return (
    <section className={cn("flex h-full min-h-0 flex-col", className)} aria-label="Ask about this brochure">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Ask about this</h2>
          <p className="text-xs text-muted-foreground">Answers come from the source document</p>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close chat">
            <PanelLeftClose />
          </Button>
        )}
      </header>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-busy={pending}>
        {messages.length === 0 && (
          <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Click any paragraph, table or chart (or highlight some text), then choose <strong>Ask about this</strong>.
          </div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.localId} className="ml-6 space-y-1.5">
              {m.context && (m.context.blockLabel || m.context.selectedText) && (
                <p className="truncate text-right text-[11px] text-muted-foreground">
                  re: {m.context.selectedText ? `“${m.context.selectedText}”` : m.context.blockLabel}
                </p>
              )}
              <p className="rounded-lg bg-brand px-3 py-2 text-sm text-white">{m.text}</p>
            </div>
          ) : (
            <AssistantMessage key={m.localId} msg={m} onRate={onRate} />
          ),
        )}
      </div>

      <form onSubmit={submit} className="space-y-2 border-t p-3">
        {context && <ContextChip context={context} onClear={onClearContext} />}
        {disabled && disabledReason && <p className="text-xs text-destructive">{disabledReason}</p>}
        <div className="flex items-end gap-2">
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder={context ? "Ask a question about the selection…" : "Ask a question about this page…"}
            aria-label="Your question"
            disabled={disabled}
          />
          <div className="flex flex-col gap-1.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Button variant="outline" size="icon" disabled aria-label="Voice input (coming soon)" tabIndex={-1}>
                    <Mic />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Voice coming soon</TooltipContent>
            </Tooltip>
            {pending ? (
              <Button type="button" size="icon" variant="outline" onClick={onStop} aria-label="Stop answer">
                <Square />
              </Button>
            ) : (
              <Button type="submit" size="icon" variant="brand" disabled={!draft.trim() || disabled} aria-label="Send question">
                <SendHorizontal />
              </Button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
