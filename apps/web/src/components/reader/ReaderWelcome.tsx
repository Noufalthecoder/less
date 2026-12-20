"use client";

import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import * as React from "react";
import { roleById, TINT } from "@/components/home/roles";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { READER_PRIORITIES, READER_ROLES, type ReaderRole } from "./personalize";

export interface ReaderPreferences {
  role: ReaderRole | null;
  /** Free-text description when role is "other". */
  otherRole?: string;
  priorities: string[];
  language: string;
}

export interface ReaderWelcomeProps {
  sellerName: string;
  buyerName: string;
  title: string;
  intro: string;
  /** "Kavya Menon, Solutions Lead" */
  preparedBy?: string;
  /** "Valid until 31 Jan 2027" */
  meta?: string;
  languages: Language[];
  busy?: boolean;
  onContinue: (prefs: ReaderPreferences) => void;
}

const NATIVE: Record<string, string> = { en: "English", ml: "മലയാളം", ta: "தமிழ்", hi: "हिन्दी" };

function RoleDot({ role }: { role: ReaderRole }) {
  if (role === "other") return <span className="size-2.5 rounded-full border border-lx-muted/50" aria-hidden />;
  const r = roleById(role);
  return <span className="size-2.5 rounded-full" style={{ background: TINT[r.tint].hex }} aria-hidden />;
}

export function ReaderWelcome({
  sellerName,
  buyerName,
  title,
  intro,
  preparedBy,
  meta,
  languages,
  busy,
  onContinue,
}: ReaderWelcomeProps) {
  const [role, setRole] = React.useState<ReaderRole | null>(null);
  const [other, setOther] = React.useState("");
  const [priorities, setPriorities] = React.useState<string[]>([]);
  const [language, setLanguage] = React.useState(languages[0]?.code ?? "en");
  const otherRef = React.useRef<HTMLInputElement>(null);

  const toggle = (p: string) => setPriorities((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : [...xs, p]));

  return (
    <main className="min-h-dvh bg-lx-canvas px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between gap-3 text-xs text-lx-muted">
          <span className="inline-flex items-center gap-2 font-medium text-lx-ink">
            <span className="grid size-7 place-items-center rounded-lg bg-lx-ink text-[13px] font-semibold text-white" aria-hidden>
              {sellerName.charAt(0)}
            </span>
            {sellerName}
          </span>
          <span>Prepared for {buyerName}</span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-lx-line bg-white shadow-[0_1px_2px_rgba(10,37,64,0.04),0_12px_40px_-20px_rgba(10,37,64,0.18)]">
          <div className="border-b border-lx-line px-6 pb-6 pt-7 sm:px-9 sm:pt-9">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-lx-accent-ink">Interactive proposal</p>
            <h1 className="mt-3 text-balance text-[1.7rem] font-semibold leading-[1.15] tracking-tight text-lx-ink sm:text-[2.1rem]">
              {title}
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-lx-muted">{intro}</p>
            {(preparedBy || meta) && (
              <p className="mt-4 text-xs text-lx-muted">
                {preparedBy}
                {preparedBy && meta && <span aria-hidden> · </span>}
                {meta}
              </p>
            )}
          </div>

          <div className="space-y-7 px-6 py-7 sm:px-9">
            <fieldset>
              <legend className="text-sm font-medium text-lx-ink">What best describes your role?</legend>
              <p className="mt-0.5 text-xs text-lx-muted">We’ll put the sections that matter to you first. Nothing is hidden.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {READER_ROLES.map((r) => {
                  const on = role === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setRole(on ? null : r.id);
                        if (r.id === "other" && !on) window.setTimeout(() => otherRef.current?.focus(), 0);
                      }}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2",
                        on ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line bg-white text-lx-ink hover:border-lx-coral",
                      )}
                    >
                      <RoleDot role={r.id} />
                      <span className="min-w-0 flex-1 leading-tight">{r.label}</span>
                      {on && <Check className="size-3.5 shrink-0" aria-hidden />}
                    </button>
                  );
                })}
              </div>
              {role === "other" && (
                <div className="mt-3">
                  <label htmlFor="reader-other-role" className="text-xs text-lx-muted">
                    Describe your responsibilities in a few words
                  </label>
                  <input
                    id="reader-other-role"
                    ref={otherRef}
                    value={other}
                    onChange={(e) => setOther(e.target.value)}
                    maxLength={80}
                    placeholder="e.g. Head of Customer Experience"
                    className="mt-1 h-10 w-full rounded-lg border border-lx-line bg-white px-3 text-base text-lx-ink placeholder:text-lx-muted/70 focus-visible:border-lx-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/30 sm:text-sm"
                  />
                </div>
              )}
            </fieldset>

            <fieldset>
              <legend className="text-sm font-medium text-lx-ink">What matters most to you?</legend>
              <p className="mt-0.5 text-xs text-lx-muted">Pick any.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {READER_PRIORITIES.map((p) => {
                  const on = priorities.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(p)}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2",
                        on ? "border-lx-accent bg-lx-rose/60 text-lx-accent-ink" : "border-lx-line bg-white text-lx-ink hover:border-lx-coral",
                      )}
                    >
                      {on && <Check className="size-3.5" aria-hidden />}
                      {p}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-medium text-lx-ink">Language for the brochure and answers</legend>
              <div className="mt-3 inline-flex flex-wrap gap-1 rounded-xl border border-lx-line bg-lx-canvas p-1">
                {languages.map((l) => {
                  const on = language === l.code;
                  return (
                    <button
                      key={l.code}
                      type="button"
                      aria-pressed={on}
                      lang={l.code}
                      onClick={() => setLanguage(l.code)}
                      className={cn(
                        "h-8 rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent",
                        on ? "bg-white font-medium text-lx-ink shadow-sm" : "text-lx-muted hover:text-lx-ink",
                      )}
                      aria-label={l.name}
                    >
                      {NATIVE[l.code] ?? l.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex gap-3 rounded-xl border border-lx-line bg-lx-canvas px-4 py-3 text-xs leading-5 text-lx-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-lx-ink" aria-hidden />
              <p>
                <span className="font-medium text-lx-ink">Privacy.</span> {sellerName} sees which sections are viewed and the
                questions asked here, without your name, to improve this proposal. If a question can’t be answered from the
                document, you choose whether to send it to their team. No account needed.
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={busy}
                onClick={() => onContinue({ role: null, priorities: [], language })}
                className="h-11 rounded-full px-4 text-sm text-lx-muted hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent disabled:opacity-50"
              >
                Skip and read as published
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onContinue({ role, otherRole: role === "other" ? other : undefined, priorities, language })}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-lx-ink px-6 text-sm font-medium text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent focus-visible:ring-offset-2 disabled:opacity-50"
              >
                Open the proposal <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-[11px] text-lx-muted">
          Shared via <span className="font-semibold text-lx-ink">LESS.</span> · Answers are generated from the source document
        </p>
      </div>
    </main>
  );
}
