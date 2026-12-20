"use client";

import { ArrowRight, ArrowUpRight, Check, Copy, MessageSquareText, Mic, PenLine, Send, Users } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Pipeline3D } from "@/components/art/Pipeline3D";
import { roleTint, SimButton } from "@/components/sim/ui";
import {
  BROCHURE_ID,
  BUYER,
  COLLECTIVE_INSIGHT,
  REQUIREMENTS,
  ROLE_IDS,
  ROLE_LABEL,
  SELLER,
  SESSIONS,
  SHARE_PATH,
  STAKEHOLDERS_BY_ROLE,
  fmtDate,
  pct,
} from "@/lib/sim/seed";
import { AUTHOR, PROPOSAL_SHORT_TITLE } from "@/lib/sim/constants";
import { useBrochureVersions, useLiveReaderHref, useLiveVersion, useReaderQuestions, useSimHydrated } from "@/lib/sim/store";
import type { ReaderQuestion, StakeholderRoleId } from "@/lib/sim/types";
import { cn } from "@/lib/utils";
import { BringContentIn } from "./BringContentIn";

// ------------------------------------------------------------------ model

type Stance = "aligned" | "question" | "unseen";

interface Seat {
  role: StakeholderRoleId;
  name: string;
  first: string;
  title: string;
  stance: Stance;
  pagesRead: number;
  /** The question that best describes where this person stands. */
  voice?: ReaderQuestion;
  openQuestion?: ReaderQuestion;
  language?: string;
  lastSeen?: { version: number; at: string };
  concern?: string;
}

const STANCE: Record<Stance, { label: string; dot: string; pill: string; ring: string; order: number }> = {
  question: { label: "Waiting on you", dot: "bg-[#e08a1e]", pill: "bg-[#e8eaf1] text-[#94560c]", ring: "#e08a1e", order: 0 },
  unseen: { label: "Not opened yet", dot: "bg-[#94c1d1]", pill: "bg-lx-cream text-[#7a5a24]", ring: "#c7ccdc", order: 1 },
  aligned: { label: "With you", dot: "bg-[#2f8f5b]", pill: "bg-[#e6f4ea] text-[#1f6b41]", ring: "#2f8f5b", order: 2 },
};

const LANGUAGE: Record<string, string> = { hi: "Hindi", ta: "Tamil", ml: "Malayalam" };

function useSeats(liveVersion: number, livePageIds: string[]): Seat[] {
  const questions = useReaderQuestions();
  return React.useMemo(() => {
    const livePages = new Set(livePageIds);
    return ROLE_IDS.map((role) => {
      const person = STAKEHOLDERS_BY_ROLE[role].person;
      const sessions = SESSIONS.filter((s) => s.role === role).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      const current = sessions.find((s) => s.version === liveVersion);
      const roleQs = questions.filter((q) => q.role === role).sort((a, b) => b.askedAt.localeCompare(a.askedAt));
      const currentQs = roleQs.filter((q) => q.version === liveVersion);
      const openQuestion = currentQs.find((q) => q.unresolved);
      const seen = Boolean(current) || currentQs.length > 0;
      const stance: Stance = !seen ? "unseen" : openQuestion ? "question" : "aligned";
      const pagesRead = current ? new Set(current.pagePath.filter((p) => livePages.has(p))).size : 0;
      return {
        role,
        name: person.name,
        first: person.name.split(" ")[0]!,
        title: person.title,
        stance,
        pagesRead,
        openQuestion,
        voice: openQuestion ?? currentQs[0] ?? roleQs[0],
        language: LANGUAGE[(current ?? sessions[0])?.language ?? "en"],
        lastSeen: sessions[0] ? { version: sessions[0].version, at: sessions[0].startedAt } : undefined,
        concern: COLLECTIVE_INSIGHT.stakeholderRows.find((r) => r.role === role)?.concern,
      };
    }).sort((a, b) => STANCE[a.stance].order - STANCE[b.stance].order);
  }, [questions, liveVersion, livePageIds]);
}

function list(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// ------------------------------------------------------------------ consensus ring

function ConsensusRing({ seats, aligned }: { seats: Seat[]; aligned: number }) {
  const r = 70;
  const gap = 7; // degrees between arcs
  const step = 360 / seats.length;
  const arc = (i: number) => {
    const a0 = ((i * step + gap / 2 - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * step - gap / 2 - 90) * Math.PI) / 180;
    return `M ${80 + r * Math.cos(a0)} ${80 + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${80 + r * Math.cos(a1)} ${80 + r * Math.sin(a1)}`;
  };
  // Aligned first so the green reads as one sweep from twelve o'clock.
  const ordered = [...seats].sort((a, b) => STANCE[b.stance].order - STANCE[a.stance].order);
  return (
    <div className="relative size-40 shrink-0" role="img" aria-label={`${aligned} of ${seats.length} stakeholders aligned`}>
      <svg viewBox="0 0 160 160" className="size-full">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#e3e5ed" strokeWidth="10" />
        {ordered.map((s, i) => (
          <path
            key={s.role}
            d={arc(i)}
            pathLength={1}
            fill="none"
            stroke={STANCE[s.stance].ring}
            strokeWidth="10"
            strokeLinecap="round"
            className="lp-draw motion-reduce:[animation:none]"
            style={{ animationDelay: `${150 + i * 110}ms` }}
          />
        ))}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-[40px] font-semibold leading-none tracking-[-0.04em] text-lx-ink tabular-nums">
            {aligned}
            <span className="text-2xl text-lx-muted">/{seats.length}</span>
          </div>
          <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-lx-muted">aligned</div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ pieces

function Avatar({ seat, size = "md" }: { seat: Seat; size?: "sm" | "md" }) {
  const { tint } = roleTint(seat.role);
  const initials = seat.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <span className={cn("relative grid shrink-0 place-items-center rounded-full font-semibold", tint.bg, tint.ink, size === "md" ? "size-10 text-[13px]" : "size-8 text-[11px]")}>
      {initials}
      <span aria-hidden className={cn("absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-white", STANCE[seat.stance].dot)} />
    </span>
  );
}

function ReadMeter({ read, total }: { read: number; total: number }) {
  return (
    <div className="min-w-0">
      <div className="flex gap-[3px]" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < read ? "bg-lx-ink" : "bg-[#dadde7]")} />
        ))}
      </div>
      <div className="mt-1.5 text-[11.5px] tabular-nums text-lx-muted">{read ? `${read} of ${total} pages` : "No pages yet"}</div>
    </div>
  );
}

function CopyLinkButton({ role, label }: { role: StakeholderRoleId; label: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    const url = `${window.location.origin}${SHARE_PATH}?role=${role}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* clipboard unavailable: still show the state so the demo flows */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <SimButton size="sm" onClick={copy} aria-live="polite">
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? "Copied" : label}
    </SimButton>
  );
}

function SeatAction({ seat }: { seat: Seat }) {
  if (seat.stance === "question")
    return (
      <SimButton asChild size="sm" variant="primary">
        <Link href={`/app/brochures/${BROCHURE_ID}/studio`}>
          Answer <ArrowRight aria-hidden />
        </Link>
      </SimButton>
    );
  if (seat.stance === "unseen") return <CopyLinkButton role={seat.role} label="Copy link" />;
  return (
    <SimButton asChild size="sm" variant="ghost" className="text-lx-muted hover:text-lx-ink max-lg:-ml-2.5">
      <a href={`${SHARE_PATH}?role=${seat.role}`} target="_blank" rel="noreferrer">
        View as {ROLE_LABEL[seat.role]} <ArrowUpRight aria-hidden />
      </a>
    </SimButton>
  );
}

function SeatRow({ seat, total, liveVersion, index }: { seat: Seat; total: number; liveVersion: number; index: number }) {
  const s = STANCE[seat.stance];
  const q = seat.voice;
  return (
    <li
      className="lx-rise grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-lx-canvas/70 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.75fr)_minmax(0,1.7fr)_9.5rem]"
      style={{ animationDelay: `${120 + index * 60}ms` }}
    >
      {/* Person */}
      <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
        <Avatar seat={seat} />
        <div className="min-w-0">
          <div className="truncate text-[14px] font-medium text-lx-ink">{seat.name}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-lx-muted">
            <span className="font-medium text-lx-ink/70">{ROLE_LABEL[seat.role]}</span>
            <span aria-hidden>·</span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[10.5px] font-medium", s.pill)}>
              <span aria-hidden className={cn("size-1.5 rounded-full", s.dot)} />
              {s.label}
            </span>
          </div>
        </div>
      </div>

      {/* Reading */}
      <div className="hidden lg:block">
        <ReadMeter read={seat.pagesRead} total={total} />
      </div>

      {/* Their voice */}
      <div className="col-span-2 min-w-0 lg:col-span-1">
        {seat.stance === "unseen" ? (
          <>
            <p className="truncate text-[13.5px] text-lx-ink">Hasn’t opened v{liveVersion} yet</p>
            <p className="mt-0.5 truncate text-xs text-lx-muted">
              {seat.lastSeen ? `Read v${seat.lastSeen.version} on ${fmtDate(seat.lastSeen.at)}` : "Never opened the link"}
              {seat.concern ? ` · cared about: ${seat.concern.charAt(0).toLowerCase()}${seat.concern.slice(1)}` : ""}
            </p>
          </>
        ) : q ? (
          <>
            <p className="flex min-w-0 items-start gap-2 text-[13.5px] text-lx-ink">
              {q.channel === "voice" ? <Mic aria-label="Asked by voice" className="mt-0.5 size-3.5 shrink-0 text-lx-muted" /> : <MessageSquareText aria-hidden className="mt-0.5 size-3.5 shrink-0 text-lx-muted" />}
              <span className="truncate">“{q.text}”</span>
            </p>
            <p className="mt-0.5 pl-[22px] text-xs text-lx-muted">
              <span className={q.unresolved ? "font-medium text-[#94560c]" : ""}>{q.unresolved ? "Not answered by the proposal" : "Answered from the source"}</span>
              <span> · {fmtDate(q.askedAt)}</span>
              {seat.language && <span> · in {seat.language}</span>}
            </p>
          </>
        ) : (
          <p className="text-[13.5px] text-lx-muted">Read quietly, no questions</p>
        )}
      </div>

      {/* Action */}
      <div className="col-span-2 flex lg:col-span-1 lg:justify-end">
        <SeatAction seat={seat} />
      </div>
    </li>
  );
}

// ------------------------------------------------------------------ page

export function SimHome() {
  const hydrated = useSimHydrated();
  const readerHref = useLiveReaderHref();
  const live = useLiveVersion();
  const versions = useBrochureVersions();
  const questions = useReaderQuestions();
  const liveVersion = hydrated ? (live?.version ?? 2) : 2;
  const livePageIds = React.useMemo(() => live?.pages.map((p) => p.id) ?? [], [live]);
  const livePages = livePageIds.length || 9;
  const seats = useSeats(liveVersion, livePageIds);

  const aligned = seats.filter((s) => s.stance === "aligned");
  const waiting = seats.filter((s) => s.stance === "question");
  const unseen = seats.filter((s) => s.stance === "unseen");

  const clauses = [
    waiting.length ? `${list(waiting.map((s) => `${s.first} (${ROLE_LABEL[s.role]})`))} ${waiting.length > 1 ? "are" : "is"} waiting on an answer` : "",
    unseen.length ? `${list(unseen.map((s) => s.first))} ${unseen.length > 1 ? "haven’t" : "hasn’t"} opened v${liveVersion} yet` : "",
  ].filter(Boolean);
  const verdict =
    aligned.length === seats.length
      ? `All ${seats.length} stakeholders are with you.`
      : `${aligned.length} of ${seats.length} stakeholders are with you. ${clauses.join(", and ")}.`;

  // Next moves: one per person who needs you, most urgent first.
  const moves = [
    ...waiting.map((s) => ({
      key: s.role,
      who: s,
      title: `Answer ${s.first}: “${s.openQuestion!.text}”`,
      detail: "The proposal doesn’t cover this, so the reader assistant had to defer to you. Add it to the next version.",
      action: (
        <SimButton asChild size="sm" variant="subtle">
          <Link href={`/app/brochures/${BROCHURE_ID}/studio`}>
            <PenLine aria-hidden /> Draft in Studio
          </Link>
        </SimButton>
      ),
    })),
    ...unseen.map((s) => ({
      key: s.role,
      who: s,
      title: `Bring ${s.first} back to v${liveVersion}`,
      detail: s.concern ? `Last time, ${s.first} flagged: ${s.concern.charAt(0).toLowerCase()}${s.concern.slice(1)}. Send their ${ROLE_LABEL[s.role]} link.` : `Send their ${ROLE_LABEL[s.role]} link.`,
      action: <CopyLinkButton role={s.role} label={`Copy ${ROLE_LABEL[s.role]} link`} />,
    })),
  ].slice(0, 3);

  // What the last revision changed, from reader questions and requirements.
  const stats = (v: number) => {
    const qs = questions.filter((q) => q.version === v);
    const rated = qs.filter((q) => q.feedback);
    return {
      unresolved: qs.filter((q) => q.unresolved).length,
      help: rated.length ? rated.filter((q) => q.feedback === "helpful").length / rated.length : 0,
    };
  };
  const v1 = stats(1);
  const v2 = stats(2);
  const gaps = REQUIREMENTS.filter((r) => r.status === "gap");
  const openGaps = gaps.filter((r) => r.afterRevision?.status !== "addressed").length;
  const changes = (versions.find((v) => v.version === 2)?.changeSummary ?? []).slice(0, 4);
  const shifts = [
    { label: "Unanswered questions", from: v1.unresolved, to: v2.unresolved, fmt: (n: number) => `${n}`, max: Math.max(v1.unresolved, v2.unresolved, 1) },
    { label: "Answers rated helpful", from: v1.help, to: v2.help, fmt: (n: number) => pct(n), max: 1 },
    { label: "Open requirement gaps", from: gaps.length, to: openGaps, fmt: (n: number) => `${n}`, max: Math.max(gaps.length, 1) },
  ];

  return (
    <div className="space-y-6">
      {/* real pipeline on your own documents (the rest of this screen is the demo workspace) */}
      <Link
        href="/app/live"
        className="flex items-center gap-3 rounded-xl border border-lx-accent/40 bg-lx-peach/40 px-4 py-3 text-sm text-lx-ink transition-colors hover:bg-lx-peach/70"
      >
        <span className="font-medium">Live workspace</span>
        <span className="min-w-0 flex-1 truncate text-lx-muted">
          Upload your own document: extract, analyse, generate, publish, then chat and talk to it.
        </span>
        <ArrowRight className="size-4 shrink-0" />
      </Link>
      {/* ------------------------------------------------ hero: where the deal stands */}
      <section className="lx-rise overflow-hidden rounded-2xl border border-lx-line bg-white">
        {/* aurora band: greeting + the content pipeline */}
        <div className="lx-aurora grid items-center gap-6 px-6 pt-7 pb-6 text-white sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:py-8">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-white/60">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-medium text-white backdrop-blur">
                <span className="relative inline-flex size-1.5">
                  <span aria-hidden className="lp-pulse absolute inset-0 rounded-full bg-[#5fe0a0]" />
                  <span className="relative size-1.5 rounded-full bg-[#5fe0a0]" />
                </span>
                Live · v{liveVersion} · {livePages} pages
              </span>
              <span className="truncate">
                {BUYER} × {SELLER}
              </span>
            </div>
            <h1 className="mt-4 text-[30px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[40px]">
              Welcome back, <span className="lx-grad-text">{AUTHOR.name.split(" ")[0]}.</span>
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/70">
              <span className="font-medium text-white">{PROPOSAL_SHORT_TITLE}.</span> {verdict}
            </p>
          </div>
          <Pipeline3D className="mx-auto max-w-[460px] lg:-my-4" />
        </div>

        {/* where everyone stands */}
        <div className="flex flex-col gap-6 p-6 sm:px-8 lg:flex-row lg:items-center lg:gap-10">
          <ConsensusRing seats={seats} aligned={aligned.length} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {seats.map((s) => (
              <span key={s.role} title={`${s.name}, ${ROLE_LABEL[s.role]}: ${STANCE[s.stance].label}`}>
                <Avatar seat={s} size="sm" />
              </span>
            ))}
            <span className="ml-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-lx-muted">
              {(["aligned", "question", "unseen"] as Stance[]).map((k) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className={cn("size-2 rounded-full", STANCE[k].dot)} />
                  <span className="tabular-nums text-lx-ink">{seats.filter((s) => s.stance === k).length}</span> {STANCE[k].label.toLowerCase()}
                </span>
              ))}
            </span>
          </div>
          <div className="flex shrink-0 flex-row gap-2">
            <SimButton asChild variant="primary" size="lg" className="lx-grad-ring">
              <Link href={`/app/brochures/${BROCHURE_ID}/studio`}>
                Open Studio <ArrowRight aria-hidden />
              </Link>
            </SimButton>
            <SimButton asChild size="lg">
              <a href={readerHref} target="_blank" rel="noreferrer">
                Open live reader <ArrowUpRight aria-hidden />
              </a>
            </SimButton>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ the board */}
      <section aria-labelledby="board-title" className="overflow-hidden rounded-2xl border border-lx-line bg-white">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-lx-line px-5 py-4 sm:px-6">
          <div>
            <h2 id="board-title" className="text-[15px] font-semibold tracking-[-0.01em] text-lx-ink">
              The buying committee
            </h2>
            <p className="mt-0.5 text-xs text-lx-muted">Who needs you first, what they read, and the last thing they asked.</p>
          </div>
          <Link href={`/app/brochures/${BROCHURE_ID}/collective`} className="group inline-flex items-center gap-1 text-[13px] font-medium text-lx-accent-ink hover:text-lx-ink">
            Collective insight <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </header>
        <div className="hidden grid-cols-[minmax(0,1.15fr)_minmax(0,0.75fr)_minmax(0,1.7fr)_9.5rem] gap-x-4 border-b border-lx-line bg-lx-canvas/60 px-6 py-2 text-[10.5px] font-medium uppercase tracking-[0.1em] text-lx-muted lg:grid">
          <span>Stakeholder</span>
          <span>Read in v{liveVersion}</span>
          <span>Their latest word</span>
          <span className="text-right">Next</span>
        </div>
        <ul className="divide-y divide-lx-line">
          {seats.map((s, i) => (
            <SeatRow key={s.role} seat={s} total={livePages} liveVersion={liveVersion} index={i} />
          ))}
        </ul>
      </section>

      {/* ------------------------------------------------ next moves + what v2 changed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section aria-labelledby="moves-title" className="rounded-2xl border border-lx-line bg-white">
          <header className="px-5 pb-2 pt-5 sm:px-6">
            <h2 id="moves-title" className="text-[15px] font-semibold tracking-[-0.01em] text-lx-ink">
              To win this deal
            </h2>
            <p className="mt-0.5 text-xs text-lx-muted">{moves.length ? `${moves.length} moves, in order of impact.` : "Nothing is blocking. Everyone has what they need."}</p>
          </header>
          {moves.length ? (
            <ol className="px-3 pb-3 sm:px-4">
              {moves.map((m, i) => (
                <li key={m.key} className="flex gap-4 rounded-xl px-2 py-4 transition-colors hover:bg-lx-canvas/70 sm:px-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lx-ink text-[12px] font-semibold tabular-nums text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium leading-snug text-lx-ink">{m.title}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-lx-muted">{m.detail}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {m.action}
                      <span className="inline-flex items-center gap-1.5 text-xs text-lx-muted">
                        <Avatar seat={m.who} size="sm" />
                        {m.who.title}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="flex items-center gap-3 px-6 pb-6 pt-2 text-sm text-lx-muted">
              <Users className="size-4" aria-hidden /> Send the link to anyone else who should see it.
            </div>
          )}
        </section>

        <section aria-labelledby="shift-title" className="flex flex-col rounded-2xl border border-lx-line bg-lx-ink p-5 text-white sm:p-6">
          <h2 id="shift-title" className="text-[15px] font-semibold tracking-[-0.01em]">
            What v2 changed
          </h2>
          <p className="mt-0.5 text-xs text-white/60">Same link, rewritten from what readers asked.</p>

          <dl className="mt-6 space-y-5">
            {shifts.map((x) => (
              <div key={x.label}>
                <dt className="flex items-baseline justify-between text-xs text-white/70">
                  {x.label}
                  <span className="tabular-nums">
                    <span className="text-white/45 line-through decoration-white/30">{x.fmt(x.from)}</span>
                    <span className="mx-1.5 text-white/40">→</span>
                    <span className="text-lg font-semibold text-white">{x.fmt(x.to)}</span>
                  </span>
                </dt>
                <dd className="mt-2 space-y-1" aria-hidden>
                  <div className="h-1 rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-white/30" style={{ width: `${(x.from / x.max) * 100}%` }} />
                  </div>
                  <div className="h-1 rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-lx-accent-bright transition-[width] duration-700" style={{ width: `${(x.to / x.max) * 100}%` }} />
                  </div>
                </dd>
              </div>
            ))}
          </dl>

          {changes.length > 0 && (
            <ul className="mt-6 space-y-2.5 border-t border-white/10 pt-5">
              {changes.map((c) => (
                <li key={c} className="flex gap-2.5 text-[12.5px] leading-snug text-white/75">
                  <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-lx-accent-bright" />
                  {c}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto flex items-center justify-between gap-3 pt-6">
            <span className="inline-flex items-center gap-1.5 text-xs text-white/60">
              <Send className="size-3.5" aria-hidden /> {live?.publishedAt ? `v${liveVersion} published ${fmtDate(live.publishedAt)}` : `v${liveVersion} live`}
            </span>
            <Link href={`/app/brochures/${BROCHURE_ID}/versions`} className="group inline-flex items-center gap-1 text-[13px] font-medium text-white hover:text-lx-butter">
              Compare versions <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </section>
      </div>

      <BringContentIn />
    </div>
  );
}
