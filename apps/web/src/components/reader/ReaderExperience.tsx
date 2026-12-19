"use client";

import { ChevronLeft, ChevronRight, MessageSquareText, Sparkles } from "lucide-react";
import * as React from "react";
import { describeBlock } from "@/components/brochure/blocks";
import { type AskTarget, BrochureRenderer } from "@/components/brochure/BrochureRenderer";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { type ChatContext, useReaderChat } from "@/components/chat/useReaderChat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ReaderBackend } from "@/lib/api";
import { useIsDesktop } from "@/lib/hooks";
import type { Page, ShareResponse } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ReaderOnboarding, type ReaderPreferences } from "./ReaderOnboarding";
import { useEventQueue } from "./useEventQueue";

interface Props {
  share: ShareResponse;
  shareToken: string;
  backend: ReaderBackend;
  /** Shown above the brochure (e.g. "Demo mode"). */
  banner?: React.ReactNode;
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

export function ReaderExperience({ share, shareToken, backend, banner }: Props) {
  const { brochure } = share;
  const pages = React.useMemo(() => [...brochure.pages].sort((a, b) => a.order - b.order), [brochure.pages]);

  const [prefs, setPrefs] = React.useState<ReaderPreferences | null>(null);
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  const [starting, setStarting] = React.useState(false);
  const [pageIndex, setPageIndex] = React.useState(0);
  const [chatOpen, setChatOpen] = React.useState(false);
  const [context, setContext] = React.useState<ChatContext | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);
  const isDesktop = useIsDesktop();

  const language = prefs?.language ?? "en";
  const chat = useReaderChat({ backend, sessionId, language });
  const track = useEventQueue(backend, sessionId);

  const page: Page | undefined = pages[pageIndex];

  React.useEffect(() => {
    if (sessionId && page) track({ type: "page_view", page_id: page.id });
  }, [page, sessionId, track]);

  const start = async (p: ReaderPreferences) => {
    setStarting(true);
    setPrefs(p);
    try {
      const res = await backend.createSession({
        share_token: shareToken,
        role: p.role,
        priorities: p.priorities.length ? p.priorities : undefined,
        language: p.language,
      });
      setSessionId(res.session_id);
    } catch (e) {
      setSessionError(e instanceof Error ? `Chat is unavailable: ${e.message}` : "Chat is unavailable.");
    } finally {
      setStarting(false);
    }
  };

  if (!prefs) {
    return (
      <div style={{ "--brand": brochure.theme.primary } as React.CSSProperties}>
        <ReaderOnboarding
          title={brochure.title}
          roles={share.roles}
          priorities={share.priorities}
          languages={share.languages}
          busy={starting}
          onContinue={start}
        />
      </div>
    );
  }

  if (!page) {
    return <main className="p-8 text-sm text-muted-foreground">This brochure has no pages.</main>;
  }

  const goTo = (i: number) => {
    setPageIndex(Math.max(0, Math.min(pages.length - 1, i)));
    mainRef.current?.scrollTo({ top: 0 });
  };

  const pageContext = (): ChatContext => ({ pageId: page.id, pageTitle: page.title });

  const onAsk = (t: AskTarget) => {
    const p = pages.find((x) => x.id === t.pageId) ?? page;
    setContext({
      pageId: t.pageId,
      pageTitle: p.title,
      blockId: t.block.id,
      blockLabel: truncate(describeBlock(t.block), 120),
      selectedText: t.selectedText,
    });
    track({ type: "ask_click", page_id: t.pageId, block_id: t.block.id, data: { has_selection: !!t.selectedText } });
    setChatOpen(true);
    // Focus after the panel/sheet has rendered.
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  const panel = (
    <ChatPanel
      messages={chat.messages}
      context={context}
      pending={chat.pending}
      disabled={!sessionId}
      disabledReason={sessionError ?? (sessionId ? undefined : "Connecting…")}
      onAsk={(q) => chat.ask(q, context ?? pageContext())}
      onStop={chat.stop}
      onRate={chat.rate}
      onClearContext={() => setContext(null)}
      onClose={() => setChatOpen(false)}
      inputRef={inputRef}
    />
  );

  const role = prefs.role;
  const relevant = (p: Page) => !!role && p.role_tags.includes(role);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-[var(--reader-h,100dvh)] flex-col" style={{ "--brand": brochure.theme.primary } as React.CSSProperties}>
        {banner}
        <header className="flex items-center gap-3 border-b px-4 py-3 md:px-6">
          <Button
            variant={chatOpen ? "secondary" : "outline"}
            size="sm"
            onClick={() => setChatOpen((o) => !o)}
            aria-expanded={chatOpen}
            aria-controls="reader-chat"
          >
            <MessageSquareText aria-hidden /> <span className="hidden sm:inline">Ask</span>
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold md:text-base">{brochure.title}</h1>
          {role && (
            <Badge variant="outline" className="hidden sm:inline-flex">
              {role}
            </Badge>
          )}
        </header>

        <div className="flex min-h-0 flex-1">
          {isDesktop && chatOpen && (
            <aside id="reader-chat" className="w-[360px] shrink-0 border-r lg:w-[400px]">
              {panel}
            </aside>
          )}

          <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto">
            <nav aria-label="Pages" className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
              <ol className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 py-2">
                {pages.map((p, i) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={i === pageIndex ? "page" : undefined}
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
                        i === pageIndex ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {relevant(p) && <Sparkles className="size-3.5 text-brand" aria-label="Recommended for your role" />}
                      {p.title}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="px-4 py-10 md:px-8">
              <BrochureRenderer
                brochure={brochure}
                page={page}
                mode="read"
                selectedBlockId={context?.blockId ?? null}
                onAsk={onAsk}
                onSelectBlock={(t) => t && track({ type: "block_select", page_id: t.pageId, block_id: t.block.id })}
              />

              <div className="mx-auto mt-12 flex max-w-3xl items-center justify-between border-t pt-6">
                <Button variant="ghost" onClick={() => goTo(pageIndex - 1)} disabled={pageIndex === 0}>
                  <ChevronLeft aria-hidden /> Previous
                </Button>
                <span className="text-xs text-muted-foreground" aria-live="polite">
                  Page {pageIndex + 1} of {pages.length}
                </span>
                <Button variant="ghost" onClick={() => goTo(pageIndex + 1)} disabled={pageIndex === pages.length - 1}>
                  Next <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>
          </main>
        </div>

        {!isDesktop && (
          <Sheet open={chatOpen} onOpenChange={setChatOpen}>
            <SheetContent side="bottom" hideClose className="h-[85dvh] p-0" id="reader-chat">
              <SheetTitle className="sr-only">Ask about this brochure</SheetTitle>
              <SheetDescription className="sr-only">Contextual chat grounded in the source document</SheetDescription>
              {panel}
            </SheetContent>
          </Sheet>
        )}
      </div>
    </TooltipProvider>
  );
}
