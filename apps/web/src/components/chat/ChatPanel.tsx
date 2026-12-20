"use client";

import {
  ArrowUpRight,
  AudioLines,
  GitCompareArrows,
  Video,
  Check,
  CornerDownRight,
  FileText,
  HelpCircle,
  Loader2,
  Mic,
  Volume2,
  VolumeX,
  PanelLeftClose,
  PhoneCall,
  SendHorizontal,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  UserRoundCheck,
  X,
} from "lucide-react";
import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Citation, FeedbackRating, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ChatContext, ChatMessage } from "./useReaderChat";
import type { VoiceControls } from "./useVoiceAgent";
import { type Comparison, comparePage, type PageInsights, pageInsights, readFileText } from "./page-insights";
import { CompareCard, VisualiseCard } from "./PageTools";
import { AudioOverviewCard, VideoOverviewCard } from "./MediaTools";
import { type CallQuestion, useVoiceCall, VoiceCallBar } from "./VoiceCall";

/** Sent by the Summarise chip: the answer stays short. */
export const SUMMARISE_PROMPT = "Summarise this page in 3 short bullet points, one line each.";

type ToolBody =
  | { kind: "visual"; insights: PageInsights }
  | { kind: "compare"; cmp: Comparison }
  | { kind: "audio"; page: Page }
  | { kind: "video" }
  | { kind: "error"; text: string };
type ToolCard = { id: string; at: number } & ToolBody;

/** A citation resolved against the brochure so it can be shown (and scrolled to) as a page/section chip. */
export interface ResolvedCitation {
  key: string;
  /** "p. 3" */
  page?: string;
  /** "Commercials" */
  section: string;
  quote?: string;
  /** True when the reader can jump to the cited block/page. */
  navigable: boolean;
}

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
  /** Resolve a citation into a page/section chip. Defaults to the raw section label. */
  resolveCitation?: (c: Citation) => ResolvedCitation | null;
  onCitationClick?: (c: Citation) => void;
  /** Offered when the source does not answer a question. */
  onShareWithSeller?: (localId: string) => void;
  /** "ZenoHosp" — used in "Send this question to ZenoHosp's team". */
  sellerName?: string;
  /** Starter questions shown before the first message. */
  suggestions?: string[];
  /** Show the "Live · qwen2.5" marker. */
  live?: boolean;
  /** Voice agent controls; the mic is shown disabled when omitted. */
  voice?: VoiceControls;
  /** Walkthrough video for this brochure; shown by the Video overview chip. */
  videoUrl?: string;
  /** Brochure title, used as the video caption. */
  videoTitle?: string;
  /** The page being read; enables Summarise / Compare / Visualise. */
  page?: Page;
  /** Open a visualisation in the large side view (like an artifact). */
  onOpenVisual?: (insights: PageInsights) => void;
  /** Who the reader is ("CEO"); the asking side of the simulated voice call. */
  askerLabel?: string;
}

/** Heuristic: did the answer say the source is silent? (The API also flags `unsupported`.) */
export const NOT_SPECIFIED_RE =
  /(does not|doesn't|do not|don't) (specify|mention|say|state|include information|contain)|not (specified|mentioned|stated)|no information/i;

export function isNotSpecified(m: ChatMessage): boolean {
  return m.role === "assistant" && m.status === "done" && (!!m.unsupported || NOT_SPECIFIED_RE.test(m.text));
}

export function ContextChip({ context, onClear }: { context: ChatContext; onClear?: () => void }) {
  const label = context.selectedText
    ? `“${context.selectedText}”`
    : (context.blockLabel ?? `Whole page: ${context.pageTitle}`);
  return (
    <div
      className="flex items-start gap-2 rounded-lg border border-lx-line bg-lx-canvas px-2.5 py-2 text-xs"
      aria-label="Attached context"
    >
      <CornerDownRight className="mt-0.5 size-3.5 shrink-0 text-lx-accent-ink" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium uppercase tracking-wider text-[10px] text-lx-muted">Asking about · {context.pageTitle}</p>
        <p className="line-clamp-2 text-lx-ink">{label}</p>
      </div>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="rounded p-0.5 text-lx-muted hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
          aria-label="Remove attached context"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

function defaultResolve(c: Citation): ResolvedCitation {
  return {
    key: c.chunk_id,
    page: c.page_number != null ? `p. ${c.page_number}` : undefined,
    section: c.section ?? "Source",
    quote: c.quote,
    navigable: false,
  };
}

function Citations({
  items,
  resolve,
  onClick,
}: {
  items: Citation[];
  resolve: (c: Citation) => ResolvedCitation | null;
  onClick?: (c: Citation) => void;
}) {
  const resolved = items
    .map((c) => ({ c, r: resolve(c) }))
    .filter((x): x is { c: Citation; r: ResolvedCitation } => !!x.r)
    // de-duplicate chips pointing at the same place
    .filter((x, i, all) => all.findIndex((y) => y.r.key === x.r.key) === i);
  if (!resolved.length) return null;
  const quote = resolved.find((x) => x.r.quote)?.r.quote;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-[10px] font-medium uppercase tracking-wider text-lx-muted">Source</p>
      <ul className="flex flex-wrap gap-1.5">
        {resolved.map(({ c, r }) => (
          <li key={r.key}>
            <button
              type="button"
              disabled={!r.navigable || !onClick}
              onClick={() => onClick?.(c)}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-lx-line bg-white px-2.5 py-1 text-xs text-lx-ink transition-colors enabled:hover:border-lx-coral enabled:hover:bg-lx-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent disabled:cursor-default"
              aria-label={`Source: ${r.page ? `${r.page}, ` : ""}${r.section}${r.navigable ? " — show in brochure" : ""}`}
            >
              <FileText className="size-3 shrink-0 text-lx-accent-ink" aria-hidden />
              {r.page && <span className="font-medium">{r.page}</span>}
              <span className="truncate">{r.section}</span>
              {r.navigable && onClick && <ArrowUpRight className="size-3 shrink-0 text-lx-muted" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
      {quote && (
        <blockquote className="line-clamp-3 border-l-2 border-lx-coral pl-2.5 text-xs leading-5 text-lx-muted">{quote}</blockquote>
      )}
    </div>
  );
}

const FEEDBACK: { rating: FeedbackRating; label: string; icon: typeof ThumbsUp }[] = [
  { rating: "helpful", label: "Helpful", icon: ThumbsUp },
  { rating: "not_helpful", label: "Not helpful", icon: ThumbsDown },
  { rating: "unclear", label: "Still unclear", icon: HelpCircle },
];

function AssistantMessage({
  msg,
  onRate,
  resolve,
  onCitationClick,
  onShareWithSeller,
  sellerName,
}: {
  msg: ChatMessage;
  onRate: ChatPanelProps["onRate"];
  resolve: (c: Citation) => ResolvedCitation | null;
  onCitationClick?: (c: Citation) => void;
  onShareWithSeller?: (localId: string) => void;
  sellerName: string;
}) {
  const notSpecified = isNotSpecified(msg);
  const offerShare = !!onShareWithSeller && (notSpecified || msg.feedback === "unclear");
  return (
    <div className="rounded-xl border border-lx-line bg-white p-3.5 text-sm shadow-[0_1px_0_rgba(10,37,64,0.03)]">
      {msg.status === "streaming" && !msg.text ? (
        <span className="inline-flex items-center gap-2 text-lx-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Reading the proposal…
        </span>
      ) : (
        <p className="whitespace-pre-wrap leading-6 text-lx-ink">
          {msg.text}
          {msg.status === "streaming" && (
            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-lx-accent/70 align-middle" aria-hidden />
          )}
        </p>
      )}
      {msg.status === "error" && (
        <p className="mt-2 text-xs text-lx-red" role="alert">
          {msg.error ?? "The answer could not be completed."}
        </p>
      )}
      {notSpecified && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-lx-cream px-2 py-0.5 text-[11px] font-medium text-[#7A4A06]">
          Not specified in the source
        </p>
      )}
      {msg.status === "done" && !notSpecified && <Citations items={msg.citations} resolve={resolve} onClick={onCitationClick} />}

      {msg.status === "done" && (
        <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Was this answer helpful?">
          {FEEDBACK.map(({ rating, label, icon: Icon }) => {
            const on = msg.feedback === rating;
            return (
              <button
                key={rating}
                type="button"
                aria-pressed={on}
                onClick={() => onRate(msg.localId, rating)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent",
                  on ? "bg-lx-ink text-white" : "text-lx-muted hover:bg-lx-canvas hover:text-lx-ink",
                )}
              >
                <Icon className="size-3.5" aria-hidden /> {label}
              </button>
            );
          })}
        </div>
      )}

      {offerShare &&
        (msg.sharedWithSeller ? (
          <p
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold">Shared with the seller.</strong> {sellerName}’s team can see this question and
              will follow up. Your other activity stays as described in the privacy notice.
            </span>
          </p>
        ) : (
          <div className="mt-3 rounded-lg border border-dashed border-lx-coral/70 bg-lx-canvas px-3 py-2.5">
            <p className="text-xs text-lx-muted">The proposal doesn’t answer this. You can ask the people who wrote it.</p>
            <button
              type="button"
              onClick={() => onShareWithSeller?.(msg.localId)}
              className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-lx-ink px-3 text-xs font-medium text-white hover:bg-lx-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2"
            >
              <UserRoundCheck className="size-3.5" aria-hidden /> Send this question to {sellerName}’s team
            </button>
            <p className="mt-1.5 text-[11px] text-lx-muted">Only this question and the section it refers to are shared.</p>
          </div>
        ))}
    </div>
  );
}

function Chip({
  icon,
  children,
  onClick,
  disabled,
  label,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="inline-flex items-center gap-1.5 rounded-full border border-lx-line bg-lx-canvas px-2.5 py-1 text-xs font-medium text-lx-ink transition-colors hover:border-lx-accent hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent disabled:opacity-40"
    >
      <span aria-hidden>{icon}</span>
      {children}
    </button>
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
  resolveCitation,
  onCitationClick,
  onShareWithSeller,
  sellerName = "the seller",
  suggestions,
  live,
  voice,
  page,
  onOpenVisual,
  videoUrl,
  videoTitle,
  askerLabel = "reader",
}: ChatPanelProps) {
  const [draft, setDraft] = React.useState("");
  const [tools, setTools] = React.useState<ToolCard[]>([]);
  const [comparing, setComparing] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const addTool = (t: ToolBody) =>
    setTools((all) => [...all, { ...t, id: `${Date.now()}-${all.length}`, at: messages.length }]);
  const visualise = () => page && addTool({ kind: "visual", insights: pageInsights(page) });
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !page) return;
    setComparing(true);
    try {
      const text = await readFileText(file);
      if (!text.trim()) throw new Error("No readable text in that file. Scanned PDFs need OCR first.");
      addTool({ kind: "compare", cmp: comparePage(page, file.name, text) });
    } catch (err) {
      addTool({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t read that file." });
    } finally {
      setComparing(false);
    }
  };
  const renderTools = (at: number) =>
    tools
      .filter((t) => t.at === at)
      .map((t) =>
        t.kind === "visual" ? (
          <VisualiseCard key={t.id} insights={t.insights} onOpen={onOpenVisual ? () => onOpenVisual(t.insights) : undefined} />
        ) : t.kind === "compare" ? (
          <CompareCard key={t.id} cmp={t.cmp} />
        ) : t.kind === "audio" ? (
          <AudioOverviewCard key={t.id} page={t.page} />
        ) : t.kind === "video" ? (
          <VideoOverviewCard key={t.id} url={videoUrl} title={videoTitle ?? "Brochure walkthrough"} />
        ) : (
          <p key={t.id} role="alert" className="rounded-lg border border-[#f2c9bb] bg-[#fdf3ef] px-3 py-2 text-xs text-[#9c3a1a]">
            {t.text}
          </p>
        ),
      );
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const resolve = resolveCitation ?? defaultResolve;

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, tools]);

  // Voice call: ask a question through the normal chat and wait for the finished answer.
  const waiter = React.useRef<{ after: number; resolve: (text: string) => void } | null>(null);
  const latestChat = React.useRef({ messages, onAsk });
  React.useEffect(() => {
    latestChat.current = { messages, onAsk };
    const w = waiter.current;
    const last = messages[messages.length - 1];
    if (w && messages.length >= w.after && last?.role === "assistant" && last.status !== "streaming") {
      waiter.current = null;
      w.resolve(last.status === "error" ? "" : last.text);
    }
  }, [messages, onAsk]);
  const askAndWait = React.useCallback(
    (q: string) =>
      new Promise<string>((resolve) => {
        waiter.current?.resolve("");
        waiter.current = { after: latestChat.current.messages.length + 2, resolve };
        latestChat.current.onAsk(q);
      }),
    [],
  );
  const callQuestions: CallQuestion[] = [
    ...(suggestions ?? []).slice(0, 2).map((q) => ({ say: q })),
    ...(page ? [{ say: "Can you summarise this page for me?", send: SUMMARISE_PROMPT }] : []),
  ];
  const call = useVoiceCall({ ask: askAndWait, questions: callQuestions, sellerName, askerLabel, pageTitle: page?.title });

  const send = (q: string) => {
    if (!q.trim() || pending || disabled) return;
    onAsk(q);
    setDraft("");
  };
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    send(draft);
  };

  return (
    <section className={cn("flex h-full min-h-0 flex-col bg-white", className)} aria-label="Ask about this proposal">
      <header className="flex items-center justify-between gap-3 border-b border-lx-line px-4 py-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-lx-ink">
            Ask about this
            {live && (
              <span className="inline-flex items-center gap-1 rounded-full border border-lx-line bg-lx-canvas px-1.5 py-0.5 font-mono text-[10px] font-normal uppercase tracking-wider text-lx-muted">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden /> Live · qwen2.5
              </span>
            )}
          </h2>
          <p className="text-xs text-lx-muted">Answers come only from the source document, with citations.</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse chat"
            className="rounded-md p-1.5 text-lx-muted hover:bg-lx-canvas hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </header>

      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto bg-lx-canvas/60 px-4 py-4"
        aria-live="polite"
        aria-busy={pending}
      >
        {messages.length === 0 && tools.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-dashed border-lx-line bg-white p-4 text-sm leading-6 text-lx-muted">
              Select any paragraph, table or figure in the proposal (or highlight a phrase), then choose{" "}
              <strong className="font-medium text-lx-ink">Ask about this</strong>.
            </div>
            {!!suggestions?.length && (
              <div>
                <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-lx-muted">Or start with</p>
                <ul className="space-y-1.5">
                  {suggestions.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        disabled={disabled || pending}
                        onClick={() => send(s)}
                        className="w-full rounded-lg border border-lx-line bg-white px-3 py-2 text-left text-sm text-lx-ink transition-colors hover:border-lx-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent disabled:opacity-50"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {renderTools(0)}
        {messages.map((m, mi) => (
          <React.Fragment key={m.localId}>
          {m.role === "user" ? (
            <div key={m.localId} className="ml-8 space-y-1">
              {m.context && (m.context.blockLabel || m.context.selectedText) && (
                <p className="truncate text-right text-[11px] text-lx-muted">
                  re: {m.context.selectedText ? `“${m.context.selectedText}”` : m.context.blockLabel}
                </p>
              )}
              <p className="rounded-xl rounded-tr-sm bg-lx-ink px-3 py-2 text-sm leading-6 text-white">{m.text}</p>
            </div>
          ) : (
            <AssistantMessage
              key={m.localId}
              msg={m}
              onRate={onRate}
              resolve={resolve}
              onCitationClick={onCitationClick}
              onShareWithSeller={onShareWithSeller}
              sellerName={sellerName}
            />
          )}
          {renderTools(mi + 1)}
          </React.Fragment>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-2 border-t border-lx-line bg-white p-3">
        {context && <ContextChip context={context} onClear={onClearContext} />}
        {disabled && disabledReason && <p className="text-xs text-lx-red">{disabledReason}</p>}
        {voice?.error && (
          <p className="text-xs text-lx-red" role="alert">
            {voice.error}
          </p>
        )}
        {voice?.micState === "recording" && <p className="text-xs text-lx-muted">Listening… tap the mic again to send.</p>}
        <VoiceCallBar call={call} askerLabel={askerLabel} sellerName={sellerName} />
        {page && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Page tools">
            <Chip icon={<FileText className="size-3.5 text-pink-500" />} onClick={() => send(SUMMARISE_PROMPT)} disabled={disabled || pending}>
              Summarise
            </Chip>
            <Chip
              icon={comparing ? <Loader2 className="size-3.5 animate-spin" /> : <GitCompareArrows className="size-3.5 text-amber-500" />}
              onClick={() => fileRef.current?.click()}
              disabled={comparing}
              label="Compare this page with a file"
            >
              Compare
            </Chip>
            <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.csv,.json,.html,.htm,text/*,application/pdf" className="hidden" onChange={onFile} />
            <Chip icon={<Sparkles className="size-3.5 text-violet-500" />} onClick={visualise}>
              Visualise
            </Chip>
            <Chip icon={<AudioLines className="size-3.5 text-sky-500" />} onClick={() => addTool({ kind: "audio", page })}>
              Audio overview
            </Chip>
            <Chip icon={<Video className="size-3.5 text-emerald-500" />} onClick={() => addTool({ kind: "video" })}>
              Video overview
            </Chip>
            <Chip
              icon={<PhoneCall className="size-3.5 text-rose-500" />}
              onClick={call.active ? call.stop : call.start}
              disabled={!call.active && (disabled || pending)}
              label={call.active ? "End the voice call" : "Start a voice call: questions asked and answered aloud"}
            >
              {call.active ? "End call" : "Voice agent"}
            </Chip>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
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
            placeholder={context ? "Ask about the selection…" : "Ask a question about this page…"}
            aria-label="Your question"
            disabled={disabled}
            className="min-h-[60px] w-full flex-1 resize-none rounded-lg border border-lx-line bg-white px-3 py-2 text-base text-lx-ink placeholder:text-lx-muted focus-visible:border-lx-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/30 disabled:opacity-50 md:text-sm"
          />
          <div className="flex flex-col gap-1.5">
            {voice ? (
              <button
                type="button"
                onClick={voice.toggleMic}
                disabled={disabled || pending || voice.micState === "transcribing"}
                aria-pressed={voice.micState === "recording"}
                aria-label={voice.micState === "recording" ? "Stop recording" : "Ask by voice"}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent disabled:opacity-40",
                  voice.micState === "recording"
                    ? "animate-pulse border-lx-red bg-lx-red text-white"
                    : "border-lx-line text-lx-ink hover:bg-lx-canvas",
                )}
              >
                {voice.micState === "transcribing" ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Mic className="size-4" aria-hidden />
                )}
              </button>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    aria-label="Voice unavailable"
                    className="inline-flex size-9 cursor-not-allowed items-center justify-center rounded-lg border border-lx-line text-lx-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
                  >
                    <Mic className="size-4" aria-hidden />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">Voice unavailable here</TooltipContent>
              </Tooltip>
            )}
            {voice && (
              <button
                type="button"
                onClick={voice.speaking ? voice.stopSpeaking : voice.toggleVoiceReplies}
                aria-pressed={voice.voiceReplies}
                aria-label={voice.speaking ? "Stop voice reply" : voice.voiceReplies ? "Turn voice replies off" : "Turn voice replies on"}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent",
                  voice.voiceReplies || voice.speaking
                    ? "border-lx-accent bg-lx-accent/10 text-lx-accent-ink"
                    : "border-lx-line text-lx-muted hover:bg-lx-canvas",
                )}
              >
                {voice.voiceReplies || voice.speaking ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
              </button>
            )}
            {pending ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop answer"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-lx-line text-lx-ink hover:bg-lx-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
              >
                <Square className="size-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draft.trim() || disabled}
                aria-label="Send question"
                className="inline-flex size-9 items-center justify-center rounded-lg bg-lx-accent text-white transition-colors hover:bg-lx-accent-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 disabled:opacity-40"
              >
                <SendHorizontal className="size-4" />
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
