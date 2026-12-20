"use client";

import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import * as React from "react";

import { LessLogo } from "@/components/home/brand/LessMark";
import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { FOCUS, WRAP, useGoTo } from "./parts";
import { Thread } from "./scene";

const FIELD =
  "mt-1 w-full border-0 border-b border-white/45 bg-transparent px-0 py-2 text-base text-white placeholder:text-white/55 focus-visible:border-white focus-visible:outline-none";

/**
 * Pinned on desktop: the thread's dot grows into a circle that floods the screen with the accent, then the form rises.
 * One DOM for every size: below lg (and for reduced motion) it is a plain accent section.
 */
export function Access() {
  const go = useGoTo();
  const reduce = useReduceMotion();
  const ref = React.useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const thread = useTransform(p, [0, 0.08], [0, 1], { clamp: true });
  const clip = useTransform(p, [0.08, 0.42], [0, 150], { clamp: true });
  const clipPath = useTransform(clip, (v) => `circle(${v}% at 50% 36%)`);
  const show = useTransform(p, [0.38, 0.52], [0, 1]);
  const rise = useTransform(p, [0.38, 0.52], [40, 0]);
  const [sent, setSent] = React.useState<string | null>(null);

  // TODO: wire this to a real endpoint. Nothing is sent or stored yet.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    setSent(name || "there");
  };

  const pinned = !reduce;
  const MOBILE = "max-lg:![clip-path:none] max-lg:!transform-none max-lg:!opacity-100";

  return (
    <section ref={ref} id="access" className={cn("relative scroll-mt-0 bg-lp-dark text-white", pinned && "lg:h-[240svh]")}>
      <div className={cn("relative overflow-hidden", pinned && "lg:sticky lg:top-0 lg:h-svh")}>
        {pinned && (
          <div className="absolute top-0 left-1/2 hidden h-[36%] w-px lg:block">
            <Thread grow={thread} className="inset-0" dark />
          </div>
        )}

        <motion.div className={cn("relative bg-lp-accent lg:h-full", MOBILE)} style={pinned ? { clipPath } : undefined}>
          <motion.div
            className={cn(WRAP, "grid gap-14 py-24 lg:h-full lg:grid-cols-12 lg:content-center lg:py-0", MOBILE)}
            style={pinned ? { opacity: show, y: rise } : undefined}
          >
            <div className="lg:col-span-6">
              <p className="font-mono text-[11px] tracking-[0.18em] text-white/75 uppercase">
                <span aria-hidden className="mr-2 inline-block size-1.5 rounded-full bg-white align-middle" />
                Request access
              </p>
              <h2 className="mt-6 text-[clamp(2.6rem,6.4vw,5.6rem)] leading-[0.96] font-medium tracking-[-0.05em]">
                Make every
                <br />
                document count.
              </h2>
              <p className="mt-6 max-w-md text-[1.05rem] leading-7 text-white/85">Give every stakeholder a clearer path from information to decision.</p>
              <a
                href="#demo"
                onClick={(e) => go(e, "#demo")}
                className={cn("mt-8 inline-flex rounded-full border border-white/50 px-5 py-2.5 text-sm text-white transition-colors hover:bg-white/10", FOCUS)}
              >
                Explore the demo
              </a>
            </div>

            <div className="lg:col-span-5 lg:col-start-8">
              {sent ? (
                <div role="status" className="border-t border-white/45 pt-8">
                  <p className="text-2xl font-medium tracking-tight">Thanks, {sent}.</p>
                  <p className="mt-3 text-sm leading-6 text-white/85">Your request is noted. In the meantime, explore the demo above.</p>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-5">
                  {[
                    ["name", "Name", "text", "name"],
                    ["email", "Work email", "email", "email"],
                    ["company", "Company", "text", "organization"],
                  ].map(([id, label, type, ac]) => (
                    <label key={id} className="block text-sm text-white/85">
                      {label}
                      <input id={id === "name" ? "lp-name" : undefined} name={id} type={type} required autoComplete={ac} className={FIELD} />
                    </label>
                  ))}
                  <label className="block text-sm text-white/85">
                    Intended use
                    <textarea name="use" rows={2} required placeholder="What would you turn into an experience?" className={cn(FIELD, "resize-none")} />
                  </label>
                  <button
                    type="submit"
                    className={cn("mt-2 w-full rounded-full bg-lp-ink px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-black", FOCUS)}
                  >
                    Request access →
                  </button>
                  <p className="text-xs text-white/70">We only ask for the essentials.</p>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  const go = useGoTo();
  const links = [
    ["Product", "#product"],
    ["Furrow AI", "#furrow"],
    ["Architecture", "#architecture"],
    ["Pricing", "/pricing"],
    ["Contact", "#access"],
  ] as const;
  return (
    <footer className="border-t border-lp-dark-line bg-lp-dark pt-14 pb-10 text-white">
      <div className={cn(WRAP, "flex flex-col gap-10 md:flex-row md:items-start md:justify-between")}>
        <div>
          <LessLogo className="text-[1.25rem] text-white" />
          <p className="mt-5 max-w-xs text-sm leading-6 text-white/55">One source. Every audience. Their own experience.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {links.map(([label, href]) => (
              <li key={label}>
                {href.startsWith("/") ? (
                  <Link href={href} className={cn("text-white/75 hover:text-white", FOCUS)}>
                    {label}
                  </Link>
                ) : (
                  <a href={href} onClick={(e) => go(e, href)} className={cn("text-white/75 hover:text-white", FOCUS)}>
                    {label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className={cn(WRAP, "mt-14 text-xs text-white/35")}>© LESS. Less content. More decisions.</p>
    </footer>
  );
}
