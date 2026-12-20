"use client";

import { ArrowUpRight, Info, Presentation, RotateCcw } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { LessMark } from "@/components/home/brand/LessMark";
import { Dialog, SimButton } from "@/components/sim/ui";
import { WORKSPACE } from "@/lib/sim/seed";
import { useLiveReaderHref, useSimStore } from "@/lib/sim/store";
import { TOUR_STEPS } from "@/lib/sim/tour";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() ?? "/app";
  const resetDemo = useSimStore((s) => s.resetDemo);
  const startTour = useSimStore((s) => s.startTour);
  const readerHref = useLiveReaderHref();
  const router = useRouter();
  const beginTour = () => {
    const here = TOUR_STEPS.findIndex((s) => s.route.split("?")[0] === pathname);
    startTour(Math.max(0, here));
    if (here < 0) router.push(TOUR_STEPS[0]!.route);
    onNavigate?.();
  };
  const [confirm, setConfirm] = React.useState(false);
  const [info, setInfo] = React.useState(false);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center px-4">
        <Link href="/app" onClick={onNavigate} className="inline-flex items-center gap-2 rounded-md text-[17px] font-semibold tracking-[-0.04em] text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40">
          <LessMark className="text-[1.45em]" />
          <span>
            LESS<span className="text-lx-accent">.</span>
          </span>
        </Link>
      </div>

      <div className="px-3 pb-3">
        <div className="flex items-center gap-2.5 rounded-lg border border-lx-line bg-white px-2.5 py-2">
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-md bg-lx-ink text-[11px] font-semibold text-white">
            ZH
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[11px] text-lx-muted">Workspace</span>
            <span className="block truncate text-[13px] font-medium text-lx-ink">{WORKSPACE.name}</span>
          </span>
        </div>
      </div>

      <nav aria-label="Product" className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-0.5">
          {NAV.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            if (item.external) {
              return (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    onClick={onNavigate}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium text-lx-muted transition-colors hover:bg-white/70 hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
                  >
                    <Icon aria-hidden className="size-4 text-lx-muted" />
                    {item.label}
                    <ArrowUpRight aria-hidden className="ml-auto size-3.5 opacity-60" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              );
            }
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40",
                    active ? "bg-white text-lx-ink shadow-[0_1px_2px_rgba(10,37,64,0.06)] ring-1 ring-lx-line" : "text-lx-muted hover:bg-white/70 hover:text-lx-ink",
                  )}
                >
                  {active && <span aria-hidden className="lx-grad-bg absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full" />}
                  <Icon aria-hidden className={cn("size-4", active ? "text-lx-accent-ink" : "text-lx-muted")} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="space-y-1 border-t border-lx-line p-3">
        <button
          type="button"
          onClick={() => setInfo(true)}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-lx-muted hover:bg-white/70 hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
        >
          <span aria-hidden className="size-1.5 rounded-full bg-lx-accent" />
          <span className="flex-1">Demo workspace</span>
          <Info aria-hidden className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={beginTour}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-lx-muted hover:bg-white/70 hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
        >
          <Presentation aria-hidden className="size-3.5" />
          Presenter tour
        </button>
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-lx-muted hover:bg-white/70 hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
        >
          <RotateCcw aria-hidden className="size-3.5" />
          Reset demo
        </button>
        <a
          href={readerHref}
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-lx-accent-ink hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
        >
          <ArrowUpRight aria-hidden className="size-3.5" />
          Open live reader
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>

      <Dialog
        open={info}
        onOpenChange={setInfo}
        title="About this demo workspace"
        description="A product simulation of LESS. for one use case. What is real and what is simulated:"
        footer={<SimButton variant="primary" onClick={() => setInfo(false)}>Got it</SimButton>}
      >
        <ul className="space-y-2.5 text-[13px] leading-relaxed text-lx-ink">
          <li>
            <strong className="font-medium">Sample client.</strong> SRM Hospitals is the demo client. The people, numbers and documents in its proposal are illustrative, not SRM Hospitals data.
          </li>
          <li>
            <strong className="font-medium">Demo data.</strong> Reader sessions, analytics and insights are simulated and marked with a <span className="rounded-full border border-dashed border-lx-muted/40 px-1.5 text-[10px] uppercase tracking-wide text-lx-muted">Demo data</span> label.
          </li>
          <li>
            <strong className="font-medium">Connectors.</strong> Paperflite, Google Drive and Salesforce are simulated connections. File upload works locally in your browser.
          </li>
          <li>
            <strong className="font-medium">Your changes.</strong> Edits, uploads and questions you ask in the live reader are saved in this browser only. Use Reset demo to start over.
          </li>
        </ul>
      </Dialog>

      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        size="sm"
        title="Reset the demo?"
        description="This removes uploads, Studio edits, saved versions and live reader questions from this browser, and restores the SRM Hospitals seed data."
        footer={
          <>
            <SimButton onClick={() => setConfirm(false)}>Cancel</SimButton>
            <SimButton
              variant="primary"
              onClick={() => {
                resetDemo();
                setConfirm(false);
              }}
            >
              Reset demo
            </SimButton>
          </>
        }
      />
    </div>
  );
}
