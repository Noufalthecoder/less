"use client";

import Link from "next/link";
import * as React from "react";

import { LessLogo } from "@/components/home/brand/LessMark";
import { cn } from "@/lib/utils";

import { Eyebrow, FOCUS, Rise, RiseLines, WRAP, useGoTo } from "./parts";

const FIELD =
  "mt-1.5 w-full rounded-lg border border-lp-dark-line bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus-visible:border-lp-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-accent/50";

export function Access() {
  const [sent, setSent] = React.useState<string | null>(null);

  // TODO: wire this to a real endpoint. Nothing is sent or stored yet.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    setSent(name || "there");
  };

  return (
    <section id="access" className="scroll-mt-20 bg-lp-dark py-24 text-white md:py-32">
      <div className={cn(WRAP, "grid gap-14 lg:grid-cols-12")}>
        <div className="lg:col-span-6">
          <Eyebrow dark>Request access</Eyebrow>
          <h2 className="mt-6 text-[clamp(2.4rem,6vw,5rem)] leading-[0.98] font-medium tracking-[-0.05em]">
            <RiseLines lines={[{ text: "Make every" }, { text: "document count." }]} />
          </h2>
          <Rise delay={0.1} className="mt-6 max-w-md text-[1.05rem] leading-7 text-white/65">
            Give every stakeholder a clearer path from information to decision.
          </Rise>
        </div>

        <Rise delay={0.1} className="lg:col-span-5 lg:col-start-8">
          {sent ? (
            <div role="status" className="rounded-2xl border border-lp-dark-line p-8">
              <p className="text-2xl font-medium tracking-tight">Thanks, {sent}.</p>
              <p className="mt-3 text-sm leading-6 text-white/65">Your request is noted. In the meantime, explore the demo above.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {[
                ["name", "Name", "text", "name"],
                ["email", "Work email", "email", "email"],
                ["company", "Company", "text", "organization"],
              ].map(([id, label, type, ac]) => (
                <label key={id} className="block text-sm text-white/80">
                  {label}
                  <input name={id} type={type} required autoComplete={ac} className={FIELD} />
                </label>
              ))}
              <label className="block text-sm text-white/80">
                Intended use
                <textarea name="use" rows={3} required placeholder="What would you turn into an experience?" className={FIELD} />
              </label>
              <button
                type="submit"
                className={cn(
                  "w-full rounded-full bg-white px-6 py-3 text-sm font-medium text-lp-ink transition-colors hover:bg-lp-accent-soft focus-visible:ring-offset-lp-dark",
                  FOCUS,
                )}
              >
                Request access
              </button>
              <p className="text-xs text-white/45">We only ask for the essentials.</p>
            </form>
          )}
        </Rise>
      </div>
    </section>
  );
}

export function LandingFooter() {
  const go = useGoTo();
  const cols = [
    { h: "Product", l: [["Overview", "#product"], ["How it works", "#how"], ["Demo", "#demo"]] },
    { h: "Furrow", l: [["Friction analysis", "#furrow"], ["Evidence", "#evidence"]] },
    { h: "Learn", l: [["Architecture", "#architecture"], ["Versions", "#versions"]] },
  ] as const;
  return (
    <footer className="border-t border-lp-dark-line bg-lp-dark pt-16 pb-10 text-white">
      <div className={cn(WRAP, "grid gap-10 md:grid-cols-12")}>
        <div className="md:col-span-5">
          <LessLogo className="text-[1.25rem] text-white" />
          <p className="mt-5 max-w-xs text-sm leading-6 text-white/55">One source. Every audience. Their own experience.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-7">
          {cols.map((c) => (
            <div key={c.h}>
              <p className="font-mono text-[11px] tracking-[0.18em] text-white/45 uppercase">{c.h}</p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {c.l.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} onClick={(e) => go(e, href)} className={cn("text-white/75 hover:text-white", FOCUS)}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-white/45 uppercase">Company</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/pricing" className={cn("text-white/75 hover:text-white", FOCUS)}>
                  Pricing
                </Link>
              </li>
              <li>
                <a href="#access" onClick={(e) => go(e, "#access")} className={cn("text-white/75 hover:text-white", FOCUS)}>
                  Contact
                </a>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <p className={cn(WRAP, "mt-14 text-xs text-white/35")}>© LESS. Less content. More decisions.</p>
    </footer>
  );
}
