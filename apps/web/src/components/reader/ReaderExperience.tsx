"use client";

import { ArrowLeft, ArrowRight, Languages, Loader2, MessageSquareText, RotateCw, Sparkles } from "lucide-react";
import * as React from "react";
import { type AskTarget, BrochureRenderer } from "@/components/brochure/BrochureRenderer";
import { motionFor } from "@/components/motion/presets";
import { ChatPanel, isNotSpecified, type ResolvedCitation } from "@/components/chat/ChatPanel";
import { type ChatContext, type ChatMessage, useReaderChat } from "@/components/chat/useReaderChat";
import { useVoiceAgent } from "@/components/chat/useVoiceAgent";
import { voiceStyleForRole } from "@/lib/voice";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ReaderBackend } from "@/lib/api";
import { useTranslatedPages, useTranslatedStrings } from "@/lib/i18n/useTranslation";
import { useIsDesktop } from "@/lib/hooks";
import type { Citation, FeedbackRating, Page, ShareResponse } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  type JourneyPage,
  orderPagesForRole,
  ROLE_DEFAULT_PRIORITIES,
  ROLE_INTRO,
  ROLE_STARTERS,
  type ReaderRole,
  roleLabel,
} from "./personalize";
import { blockLabel } from "./block-label";
import type { ReaderRecorder } from "./recorder";
import { type ReaderPreferences, ReaderWelcome } from "./ReaderWelcome";

export interface ReaderBranding {
  sellerName: string;
  /** Short seller name for "Send to Lumen's team". */
  sellerShort: string;
  buyerName: string;
  /** Shorter title for the welcome screen (defaults to the brochure title). */
  title?: string;
  intro: string;
  preparedBy?: string;
  meta?: string;
}

interface Props {
  share: ShareResponse;
  shareToken: string;
  backend: ReaderBackend;
  branding?: ReaderBranding;
  /** From ?role= — skips the welcome step. */
  initialRole?: ReaderRole | null;
  /** Records page views, signals, questions and feedback (simulation store). */
  recorder?: ReaderRecorder;
  /** Resolve a citation to a brochure location. */
  resolveCitation?: (c: Citation, pages: Page[]) => (ResolvedCitation & { pageId?: string; blockId?: string }) | null;
  live?: boolean;
  /** Shown above the brochure (e.g. "Demo mode"). */
  banner?: React.ReactNode;
  /**
   * Brochure written for one stakeholder (e.g. ZenoHosp for the CEO): skips the role welcome and
   * uses this label, intro line and starter questions instead of the Northwind role set.
   */
  audience?: { label: string; intro: string; starters: string[] };
}

const DEFAULT_BRANDING: ReaderBranding = {
  sellerName: "The author",
  sellerShort: "the author",
  buyerName: "you",
  intro: "An interactive version of this document. Select anything to ask about it.",
};

const INACTIVE_AFTER_MS = 30_000;

export function ReaderExperience({
  share,
  shareToken,
  backend,
  branding = DEFAULT_BRANDING,
  initialRole = null,
  recorder,
  resolveCitation,
  live,
  banner,
  audience,
}: Props) {
  const { brochure } = share;
  const [prefs, setPrefs] = React.useState<ReaderPreferences | null>(() =>
    audience
      ? { role: "other", otherRole: audience.label, priorities: [], language: "en" }
      : initialRole
      ? {
          role: initialRole,
          priorities: initialRole === "other" ? [] : ROLE_DEFAULT_PRIORITIES[initialRole],
          language: "en",
        }
      : null,
  );
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  const [starting, setStarting] = React.useState(false);
  const [pageIndex, setPageIndex] = React.useState(0);
  const [chatOpen, setChatOpen] = React.useState(false);
  const [context, setContext] = React.useState<ChatContext | null>(null);
  const [language, setLanguage] = React.useState(prefs?.language ?? "en");
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);
  const isDesktop = useIsDesktop();
  /** chat localId → recorded question id */
  const questionIds = React.useRef(new Map<string, string>());

  const journey: JourneyPage[] = React.useMemo(() => orderPagesForRole(brochure.pages, prefs?.role), [brochure.pages, prefs?.role]);
  const pagesInOrder = React.useMemo(() => journey.map((j) => j.page), [journey]);
  const current = journey[pageIndex];
  const page = current?.page;
  const role = prefs?.role ?? null;
  const who = roleLabel(role, prefs?.otherRole);

  // ------------------------------------------------------------ language: brochure + reader chrome follow the switch
  // Only the open page's content is translated (small requests, so the free endpoint isn't hammered);
  // page titles go with the interface strings below. Other pages translate when opened, then stay cached.
  const openPages = React.useMemo(() => (page ? [page] : []), [page]);
  const translation = useTranslatedPages(openPages, language);
  const shownPage = translation.pages[0] ?? page;
  const headerTitle = branding.title ?? brochure.title;
  const recommendedTotal = journey.filter((j) => j.recommended).length;
  const footerNote = `Answers are generated from ${branding.sellerName}’s source document and may need confirmation for contractual use.`;
  const ui = useTranslatedStrings(
    [
      headerTitle,
      `${branding.sellerName} · for ${branding.buyerName}`,
      `Reading as ${who}`,
      "Ask",
      "Ask about this page",
      "Previous",
      "Next",
      "recommended",
      `Recommended for ${who}`,
      "Select any block to ask about it",
      "Change role or language",
      `Page ${pageIndex + 1} of ${journey.length}`,
      audience ? `Written for the ${audience.label}` : `Personalised for ${who}`,
      `${recommendedTotal} of ${journey.length} pages recommended`,
      ...(role ? [audience?.intro ?? ROLE_INTRO[role]] : []),
      ...(prefs?.priorities ?? []),
      ...brochure.pages.map((p) => p.title),
      footerNote,
    ],
    language,
  );
  const tr = ui.tr;
  const translating = translation.loading || ui.loading;
  const translationError = translation.error ?? ui.error;

  // ------------------------------------------------------------ session
  const startSession = React.useCallback(
    async (p: ReaderPreferences) => {
      setStarting(true);
      try {
        const res = await backend.createSession({
          share_token: shareToken,
          role: p.role ? roleLabel(p.role, p.otherRole) : undefined,
          priorities: p.priorities.length ? p.priorities : undefined,
          language: p.language,
        });
        const id = recorder?.startSession({
          role: p.role,
          roleText: roleLabel(p.role, p.otherRole),
          priorities: p.priorities,
          language: p.language,
          device: window.matchMedia?.("(min-width: 768px)").matches === false ? "mobile" : "desktop",
          fallbackId: res.session_id,
        });
        setSessionId(id ?? res.session_id);
      } catch (e) {
        setSessionError(e instanceof Error ? `Chat is unavailable: ${e.message}` : "Chat is unavailable.");
      } finally {
        setStarting(false);
      }
    },
    [backend, recorder, shareToken],
  );

  // ?role= skips the welcome; start the session once on mount.
  const autoStarted = React.useRef(false);
  React.useEffect(() => {
    if (prefs && !sessionId && !autoStarted.current) {
      autoStarted.current = true;
      void startSession(prefs);
    }
  }, [prefs, sessionId, startSession]);

  const onContinue = (p: ReaderPreferences) => {
    autoStarted.current = true;
    setPrefs(p);
    setLanguage(p.language);
    setPageIndex(0);
    void startSession(p);
  };

  // ------------------------------------------------------------ chat
  const voiceRef = React.useRef<((text: string) => void) | null>(null);
  const onAnswered = React.useCallback(
    (answer: ChatMessage, question: string, ctx: ChatContext) => {
      voiceRef.current?.(answer.text);
      if (!recorder || !sessionId) return;
      const block = brochure.pages.find((p) => p.id === ctx.pageId)?.blocks.find((b) => b.id === ctx.blockId);
      const id = recorder.question({
        sessionId,
        pageId: ctx.pageId,
        blockId: ctx.blockId ?? null,
        role,
        language,
        text: question,
        answer: answer.text,
        citations: block?.source_chunk_ids ?? [],
        notSpecified: isNotSpecified(answer),
      });
      if (id) questionIds.current.set(answer.localId, id);
    },
    [brochure.pages, language, recorder, role, sessionId],
  );
  const onRated = React.useCallback(
    (answer: ChatMessage, rating: FeedbackRating) => {
      const id = questionIds.current.get(answer.localId);
      if (id) recorder?.feedback(id, rating);
      if (rating === "not_helpful" && sessionId && answer.context) recorder?.signal(sessionId, answer.context.pageId, "not_helpful");
    },
    [recorder, sessionId],
  );

  const chat = useReaderChat({ backend, sessionId, language, onAnswered, onRated });

  // ------------------------------------------------------------ voice agent (mic -> chat -> spoken reply)
  const voiceAgent = useVoiceAgent({
    backend,
    sessionId,
    language,
    style: voiceStyleForRole(role, prefs?.otherRole),
    onTranscript: (text) => chat.ask(text, context ?? pageContext()),
  });
  React.useEffect(() => {
    voiceRef.current = voiceAgent.onAnswerReady;
  });

  const shareWithSeller = (localId: string) => {
    const id = questionIds.current.get(localId);
    if (id) recorder?.shareWithSeller(id);
    chat.markShared(localId);
  };

  // ------------------------------------------------------------ reading signals (§6.2) — signals, not proof
  const visits = React.useRef(new Map<string, number>());
  const lastActivity = React.useRef(0);
  const activeSec = React.useRef(0);

  React.useEffect(() => {
    if (!sessionId || !page) return;
    const n = (visits.current.get(page.id) ?? 0) + 1;
    visits.current.set(page.id, n);
    recorder?.pageView(sessionId, page.id);
    if (n > 1) recorder?.signal(sessionId, page.id, "revisit");
    activeSec.current = 0;
    lastActivity.current = Date.now();

    const bump = () => {
      lastActivity.current = Date.now();
    };
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastActivity.current < INACTIVE_AFTER_MS) activeSec.current += 1;
    }, 1000);
    const evs = ["pointermove", "keydown", "wheel", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));

    // Scroll reversals within the page.
    const el = mainRef.current;
    let lastY = el?.scrollTop ?? 0;
    let dir = 0;
    let travelled = 0;
    let reversals = 0;
    const onScroll = () => {
      if (!el) return;
      bump();
      const y = el.scrollTop;
      const d = Math.sign(y - lastY);
      travelled += Math.abs(y - lastY);
      lastY = y;
      if (d && dir && d !== dir && travelled > 160) {
        reversals += 1;
        travelled = 0;
        if (d < 0 && reversals <= 3) recorder?.signal(sessionId, page.id, "scroll_reversal");
      }
      if (d) dir = d;
    };
    el?.addEventListener("scroll", onScroll, { passive: true });

    const pageId = page.id;
    return () => {
      window.clearInterval(tick);
      evs.forEach((e) => window.removeEventListener(e, bump));
      el?.removeEventListener("scroll", onScroll);
      if (activeSec.current > 0) recorder?.dwell(sessionId, pageId, activeSec.current);
    };
  }, [page, recorder, sessionId]);

  // ------------------------------------------------------------ navigation
  const goTo = React.useCallback(
    (i: number) => {
      setPageIndex(Math.max(0, Math.min(journey.length - 1, i)));
      mainRef.current?.scrollTo({ top: 0 });
    },
    [journey.length],
  );

  const flashBlock = (blockId?: string) => {
    window.setTimeout(() => {
      const el = blockId ? document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(blockId)}"]`) : null;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.animate?.(
        [
          { boxShadow: "0 0 0 0 rgba(235,80,39,0)", backgroundColor: "rgba(255,233,168,0)" },
          { boxShadow: "0 0 0 6px rgba(235,80,39,0.28)", backgroundColor: "rgba(255,233,168,0.55)", offset: 0.25 },
          { boxShadow: "0 0 0 0 rgba(235,80,39,0)", backgroundColor: "rgba(255,233,168,0)" },
        ],
        { duration: 1800, easing: "ease-out" },
      );
    }, 80);
  };

  const resolve = React.useCallback(
    (c: Citation) => resolveCitation?.(c, pagesInOrder) ?? null,
    [pagesInOrder, resolveCitation],
  );

  const onCitationClick = (c: Citation) => {
    const r = resolveCitation?.(c, pagesInOrder);
    if (!r?.pageId) return;
    const idx = journey.findIndex((j) => j.page.id === r.pageId);
    if (idx >= 0 && idx !== pageIndex) setPageIndex(idx);
    if (!isDesktop) setChatOpen(false);
    flashBlock(r.blockId);
  };

  // ------------------------------------------------------------ welcome
  if (!prefs) {
    return (
      <div style={{ "--brand": brochure.theme.primary } as React.CSSProperties}>
        {banner}
        <ReaderWelcome
          sellerName={branding.sellerName}
          buyerName={branding.buyerName}
          title={branding.title ?? brochure.title}
          intro={branding.intro}
          preparedBy={branding.preparedBy}
          meta={branding.meta}
          languages={share.languages}
          busy={starting}
          onContinue={onContinue}
        />
      </div>
    );
  }

  if (!page || !current) {
    return <main className="p-8 text-sm text-lx-muted">This brochure has no pages.</main>;
  }

  const pageContext = (): ChatContext => ({ pageId: page.id, pageTitle: page.title });

  const onAsk = (t: AskTarget) => {
    const p = brochure.pages.find((x) => x.id === t.pageId) ?? page;
    setContext({
      pageId: t.pageId,
      pageTitle: tr(p.title),
      blockId: t.block.id,
      blockLabel: blockLabel(t.block, 120),
      selectedText: t.selectedText,
    });
    if (sessionId) recorder?.explanationOpened(sessionId, t.pageId, t.block.id);
    setChatOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const recommendedCount = journey.filter((j) => j.recommended).length;
  const next = journey[pageIndex + 1];
  const prev = journey[pageIndex - 1];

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
      resolveCitation={resolveCitation ? resolve : undefined}
      onCitationClick={resolveCitation ? onCitationClick : undefined}
      onShareWithSeller={shareWithSeller}
      sellerName={branding.sellerShort}
      suggestions={audience?.starters ?? ROLE_STARTERS[role ?? "other"]}
      live={live}
      voice={voiceAgent.available ? voiceAgent.controls : undefined}
    />
  );

  return (
    <TooltipProvider delayDuration={150}>
      <div
        className="flex h-[var(--reader-h,100dvh)] flex-col bg-lx-canvas text-lx-ink"
        style={{ "--brand": brochure.theme.primary } as React.CSSProperties}
      >
        {banner}
        <header className="flex items-center gap-2 border-b border-lx-line bg-white px-3 py-2.5 sm:gap-3 md:px-5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-lx-ink text-sm font-semibold text-white"
            aria-hidden
            title={branding.sellerName}
          >
            {branding.sellerName.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-lx-muted">{tr(`${branding.sellerName} · for ${branding.buyerName}`)}</p>
            <h1 className="truncate text-sm font-semibold leading-tight">{tr(headerTitle)}</h1>
          </div>
          <label className="relative inline-flex shrink-0 items-center" htmlFor="reader-lang">
            <span className="sr-only">Language</span>
            {translating ? (
              <Loader2 className="pointer-events-none absolute left-2 size-3.5 animate-spin text-lx-accent-ink" aria-label="Translating" />
            ) : (
              <Languages className="pointer-events-none absolute left-2 size-3.5 text-lx-muted" aria-hidden />
            )}
            <select
              id="reader-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="h-8 rounded-lg border border-lx-line bg-white pl-7 pr-2 text-xs text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
            >
              {share.languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          {audience ? (
            <span className="hidden h-8 items-center gap-1.5 rounded-full border border-lx-line bg-lx-canvas px-3 text-xs text-lx-ink md:inline-flex">
              Written for <strong className="font-semibold">{audience.label}</strong>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setPrefs(null);
                setPageIndex(0);
              }}
              className="hidden h-8 items-center gap-1.5 rounded-full border border-lx-line bg-lx-canvas px-3 text-xs text-lx-ink hover:border-lx-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent md:inline-flex"
              aria-label={`Reading as ${who}. Change role`}
            >
              {tr(`Reading as ${who}`)}
            </button>
          )}
          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            aria-expanded={chatOpen}
            aria-controls="reader-chat"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2",
              chatOpen ? "bg-lx-cream text-lx-ink" : "bg-lx-ink text-white hover:bg-black",
            )}
          >
            <MessageSquareText className="size-3.5" aria-hidden /> {tr("Ask")}
          </button>
        </header>
        {translationError && (
          <div role="alert" className="flex items-center gap-2 border-b border-[#d4d8e4] bg-[#f7f8fa] px-4 py-2 text-xs text-[#9c2a12]">
            <span className="min-w-0 flex-1">{translationError} Untranslated text stays in English until then.</span>
            <button
              type="button"
              onClick={() => {
                translation.retry();
                ui.retry();
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d4d8e4] bg-white px-2.5 py-1 font-medium hover:border-[#9c2a12]"
            >
              <RotateCw className="size-3" aria-hidden /> Retry
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          {isDesktop && chatOpen && (
            <aside id="reader-chat" className="w-[380px] shrink-0 border-r border-lx-line lg:w-[420px]">
              {panel}
            </aside>
          )}

          <main ref={mainRef} lang={language} className="min-w-0 flex-1 overflow-y-auto">
            <nav aria-label="Pages" className="sticky top-0 z-20 border-b border-lx-line bg-lx-canvas/95 backdrop-blur">
              <ol className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 py-2 md:px-6 [scrollbar-width:none]">
                {journey.map((j, i) => (
                  <li key={j.page.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={i === pageIndex ? "page" : undefined}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent",
                        i === pageIndex ? "bg-white font-medium text-lx-ink shadow-[0_0_0_1px_var(--color-lx-line)]" : "text-lx-muted hover:text-lx-ink",
                      )}
                    >
                      <span className="font-mono text-[10px] text-lx-muted">{String(i + 1).padStart(2, "0")}</span>
                      {tr(j.page.title)}
                      {j.recommended && (
                        <span className="size-1.5 rounded-full bg-lx-accent" aria-label={`Recommended for ${who}`} />
                      )}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-10">
              <div className="mx-auto max-w-3xl">
                {pageIndex === 0 && role && (
                  <section
                    aria-label="Your reading path"
                    className="mb-8 rounded-2xl border border-lx-line bg-white px-5 py-4 sm:px-6"
                  >
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-lx-accent-ink">
                      <Sparkles className="size-3" aria-hidden /> {tr(audience ? `Written for the ${audience.label}` : `Personalised for ${who}`)}
                      {recommendedCount > 0 && (
                        <span className="text-lx-muted">· {tr(`${recommendedCount} of ${journey.length} pages recommended`)}</span>
                      )}
                    </p>
                    <p className="mt-2 text-[15px] leading-relaxed text-lx-ink">{tr(audience?.intro ?? ROLE_INTRO[role])}</p>
                    {!audience && (
                    <button
                      type="button"
                      onClick={() => {
                        setPrefs(null);
                        setPageIndex(0);
                      }}
                      className="mt-2 text-xs font-medium text-lx-accent-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent md:hidden"
                    >
                      {tr("Change role or language")}
                    </button>
                    )}
                    {!!prefs.priorities.length && (
                      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Your priorities">
                        {prefs.priorities.map((p) => (
                          <li key={p} className="rounded-full border border-lx-line bg-lx-canvas px-2.5 py-0.5 text-xs text-lx-muted">
                            {tr(p)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}

                <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-lx-muted">
                  <span className="font-mono">{tr(`Page ${pageIndex + 1} of ${journey.length}`)}</span>
                  {current.recommended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-lx-rose/70 px-2 py-0.5 font-medium text-lx-accent-ink">
                      <Sparkles className="size-3" aria-hidden /> {tr(`Recommended for ${who}`)}
                    </span>
                  )}
                  <span className="ml-auto hidden text-lx-muted sm:inline">{tr("Select any block to ask about it")}</span>
                </div>

                <div className="rounded-2xl border border-lx-line bg-white px-5 py-7 sm:px-9 sm:py-10">
                  <BrochureRenderer
                    brochure={brochure}
                    page={shownPage ?? page}
                    mode="read"
                    selectedBlockId={context?.blockId ?? null}
                    onAsk={onAsk}
                    motion={motionFor({ brochureId: brochure.id ?? brochure.title, role: prefs?.otherRole ?? role, pageIndex })}
                  />
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  {prev ? (
                    <button
                      type="button"
                      onClick={() => goTo(pageIndex - 1)}
                      className="group rounded-xl border border-lx-line bg-white px-4 py-3 text-left transition-colors hover:border-lx-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
                    >
                      <span className="flex items-center gap-1 text-[11px] text-lx-muted">
                        <ArrowLeft className="size-3" aria-hidden /> {tr("Previous")}
                      </span>
                      <span className="mt-0.5 block truncate text-sm font-medium">{tr(prev.page.title)}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  {next ? (
                    <button
                      type="button"
                      onClick={() => goTo(pageIndex + 1)}
                      className="rounded-xl border border-lx-line bg-white px-4 py-3 text-right transition-colors hover:border-lx-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent"
                    >
                      <span className="flex items-center justify-end gap-1 text-[11px] text-lx-muted">
                        {tr("Next")} {next.recommended && <span className="text-lx-accent-ink">· {tr("recommended")}</span>}
                        <ArrowRight className="size-3" aria-hidden />
                      </span>
                      <span className="mt-0.5 block truncate text-sm font-medium">{tr(next.page.title)}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
                <p className="mt-8 text-center text-[11px] text-lx-muted">
                  Shared via <span className="font-semibold text-lx-ink">LESS.</span> · {tr(footerNote)}
                </p>
              </div>
            </div>
          </main>
        </div>

        {!isDesktop && !chatOpen && (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="fixed bottom-4 left-1/2 z-30 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-lx-ink px-5 text-sm font-medium text-white shadow-[0_10px_30px_-8px_rgba(10,37,64,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2"
          >
            <MessageSquareText className="size-4" aria-hidden /> {tr("Ask about this page")}
          </button>
        )}

        {!isDesktop && (
          <Sheet open={chatOpen} onOpenChange={setChatOpen}>
            <SheetContent side="bottom" hideClose className="h-[85dvh] overflow-hidden p-0" id="reader-chat">
              <SheetTitle className="sr-only">Ask about this proposal</SheetTitle>
              <SheetDescription className="sr-only">Contextual chat grounded in the source document</SheetDescription>
              <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-lx-line" aria-hidden />
              <div className="min-h-0 flex-1">{panel}</div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </TooltipProvider>
  );
}
