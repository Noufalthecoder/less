"use client";

import { AlertTriangle, ArrowUpRight, Check, CheckCircle2, Copy, Globe2, Loader2, Rocket, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useReduceMotion } from "@/components/home/motion";
import Link from "next/link";
import * as React from "react";
import { Dialog, Pill } from "@/components/sim/ui";
import { useBrochureVersions, usePublishSettings, useSimStore, useStudioPages } from "@/lib/sim/store";
import { NOT_IN_SOURCE_PREFIX } from "@/lib/sim/zenohosp/brochures";
import { cn } from "@/lib/utils";
import { useCopy, useOrigin } from "./hooks";
import { brochureMeta } from "./lib/brochure-meta";
import { unsupportedBlocks } from "./publish/checklist";
import { Btn } from "./ui";

type State = "ok" | "warn" | "fail";
type Phase = { kind: "idle" } | { kind: "publishing"; step: number } | { kind: "done"; version: number };

function Row({ state, title, detail, children }: { state: State; title: React.ReactNode; detail?: React.ReactNode; children?: React.ReactNode }) {
  const Icon = state === "ok" ? CheckCircle2 : state === "warn" ? AlertTriangle : XCircle;
  return (
    <li className="flex gap-3 py-2.5">
      <Icon
        aria-label={state === "ok" ? "Passed" : state === "warn" ? "Needs attention" : "Required"}
        className={cn("mt-0.5 size-4 shrink-0", state === "ok" ? "text-emerald-700" : state === "warn" ? "text-amber-600" : "text-lx-accent-ink")}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-lx-ink">{title}</p>
        {detail && <p className="mt-0.5 text-[12.5px] leading-5 text-lx-muted">{detail}</p>}
        {children}
      </div>
    </li>
  );
}

/**
 * "Release & publish": a short checklist and a version note, then the draft is saved as a new
 * version (if there is one) and published — or the latest version is published as is.
 */
export function ReleaseDialog({ brochureId, open, onOpenChange }: { brochureId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const meta = brochureMeta(brochureId);
  const reduced = useReduceMotion();
  const origin = useOrigin();
  const { copied, copy } = useCopy();
  const versions = useBrochureVersions(brochureId);
  const settings = usePublishSettings(brochureId);
  const { pages, isDraft } = useStudioPages(brochureId);
  const draft = useSimStore((s) => s.drafts[brochureId]);
  const saveVersion = useSimStore((s) => s.saveVersion);
  const publishVersion = useSimStore((s) => s.publishVersion);
  const discardDraft = useSimStore((s) => s.discardDraft);

  const [approved, setApproved] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [phase, setPhase] = React.useState<Phase>({ kind: "idle" });

  // Reset each time the dialog opens (adjusting state during render).
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setApproved(false);
      setNote("");
      setPhase({ kind: "idle" });
    }
  }

  const latest = versions[versions.length - 1];
  const live = settings.liveVersion;
  const changed = isDraft && !!draft && JSON.stringify(draft.pages) !== JSON.stringify(latest?.pages ?? []);
  const nextVersion = (latest?.version ?? 0) + 1;
  const target: { kind: "new"; version: number } | { kind: "existing"; version: number } | null = changed
    ? { kind: "new", version: nextVersion }
    : latest && latest.version !== live
      ? { kind: "existing", version: latest.version }
      : null;

  const unsupported = unsupportedBlocks(pages);
  const edits = (draft?.edits ?? []).flatMap((e) => e.summary.split("; ")).filter((x) => /^(Chat edit|AI edit)/.test(x));
  const reviewed = edits.filter((x) => /values reviewed by author/.test(x)).length;
  const notInSource = pages.flatMap((p) => p.blocks).filter((b) => b.type === "callout" && b.content.title.startsWith(NOT_IN_SOURCE_PREFIX));
  const needsGapCallout = !!meta?.zhRole;
  const blocking = !approved || !target || phase.kind !== "idle";

  const release = async () => {
    if (blocking || !target) return;
    const stepMs = reduced ? 0 : 450;
    for (let step = 0; step < 3; step++) {
      setPhase({ kind: "publishing", step });
      await new Promise((r) => setTimeout(r, stepMs));
    }
    let version: number | null = target.version;
    if (target.kind === "new") {
      version = saveVersion(brochureId, `v${target.version} — ${note.trim() || "Edited in Studio"}`);
    } else if (isDraft) {
      discardDraft(brochureId); // opened in edit mode but nothing changed
    }
    if (version === null) return setPhase({ kind: "idle" });
    publishVersion(brochureId, version);
    setPhase({ kind: "done", version });
  };

  const shareUrl = `${origin}${settings.sharePath}`;
  const steps = target
    ? [
        "Checking evidence and fact checks",
        target.kind === "new" ? `Saving the draft as v${target.version}` : `Freezing v${target.version}`,
        `Pointing ${settings.sharePath} to v${target.version}`,
      ]
    : [];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => phase.kind !== "publishing" && onOpenChange(o)}
      title={phase.kind === "done" ? "Released" : "Release & publish"}
      description={phase.kind === "done" ? undefined : meta?.title}
      footer={
        phase.kind === "done" ? (
          <Btn variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Btn>
        ) : (
          <>
            <Btn variant="ghost" onClick={() => onOpenChange(false)} disabled={phase.kind === "publishing"}>
              Cancel
            </Btn>
            <Btn variant="accent" size="lg" onClick={release} disabled={blocking}>
              {phase.kind === "publishing" ? <Loader2 className="animate-spin" aria-hidden /> : <Rocket aria-hidden />}
              {target ? `Publish v${target.version}` : "Nothing to publish"}
            </Btn>
          </>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {phase.kind === "done" ? (
          <motion.div
            key="done"
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
            role="status"
          >
            <div className="flex items-center gap-3">
              <motion.span
                initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="grid size-10 place-items-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              >
                <Check className="size-5" aria-hidden />
              </motion.span>
              <div>
                <Pill tone="success">Live · v{phase.version}</Pill>
                <p className="mt-1 text-[13px] text-lx-muted">Anyone with the link now sees v{phase.version}.</p>
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Share link</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-lx-line bg-lx-canvas/60 px-3 py-2">
                  <Globe2 className="size-4 shrink-0 text-lx-muted" aria-hidden />
                  <code className="min-w-0 truncate font-mono text-[13px] text-lx-ink">{shareUrl}</code>
                </div>
                <div className="flex gap-2">
                  <Btn variant="primary" size="lg" className="flex-1 sm:flex-none" onClick={() => copy("live", shareUrl)}>
                    {copied === "live" ? <Check aria-hidden /> : <Copy aria-hidden />} {copied === "live" ? "Copied" : "Copy"}
                  </Btn>
                  <a
                    href={settings.sharePath}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-lx-line bg-white px-3 text-[13px] font-medium text-lx-ink hover:bg-lx-canvas"
                  >
                    Open <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                </div>
              </div>
            </div>
            <Link href={`/app/brochures/${brochureId}/publish`} className="inline-block text-[12.5px] text-lx-accent-ink hover:underline">
              Access, languages and QR code
            </Link>
          </motion.div>
        ) : phase.kind === "publishing" ? (
          <motion.ol key="publishing" className="space-y-2.5 py-2" aria-live="polite">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-2.5 text-[13px]">
                {i < phase.step ? (
                  <CheckCircle2 className="size-4 text-emerald-700" aria-hidden />
                ) : i === phase.step ? (
                  <Loader2 className="size-4 animate-spin text-lx-accent-ink" aria-hidden />
                ) : (
                  <span className="size-4 rounded-full border border-lx-line" aria-hidden />
                )}
                <span className={i <= phase.step ? "text-lx-ink" : "text-lx-muted"}>{s}</span>
              </li>
            ))}
          </motion.ol>
        ) : (
          <motion.div key="idle" className="space-y-3">
            <p className="text-[13px] leading-5 text-lx-muted">
              {target?.kind === "new" ? (
                <>
                  Your edits become <strong className="font-medium text-lx-ink">v{target.version}</strong> and go live at{" "}
                  <code className="font-mono text-lx-ink">{settings.sharePath}</code>.
                </>
              ) : target ? (
                <>
                  <strong className="font-medium text-lx-ink">v{target.version}</strong> goes live at <code className="font-mono text-lx-ink">{settings.sharePath}</code>.
                </>
              ) : (
                <>v{live} is already live and there are no new edits.</>
              )}
            </p>
            <ul className="divide-y divide-lx-line border-y border-lx-line">
              <Row
                state={unsupported.length ? "warn" : "ok"}
                title={unsupported.length ? `${unsupported.length} block${unsupported.length > 1 ? "s" : ""} without a source citation` : "Every block cites the source"}
                detail={unsupported.length ? unsupported.slice(0, 2).map((u) => `${u.pageTitle} · ${u.label}`).join(" / ") : `Each claim links to ${meta?.sourceFilename ?? "the source"}.`}
              />
              <Row
                state={reviewed ? "warn" : "ok"}
                title={edits.length === 0 ? "No AI edits in this release" : reviewed ? `Fact checks: ${reviewed} of ${edits.length} edits approved with flagged values` : `Fact checks passed on ${edits.length} applied edit${edits.length > 1 ? "s" : ""}`}
                detail={edits.length ? "Numbers, dates, currency and commitments were checked on every chat edit." : "Content is as generated from the source."}
              />
              {needsGapCallout && (
                <Row
                  state={notInSource.length ? "ok" : "warn"}
                  title={notInSource.length ? "“Not in the source” callout present" : "No “Not in the source” callout"}
                  detail={notInSource.length ? notInSource.map((b) => (b.type === "callout" ? b.content.title : "")).join(" · ") : "Readers won’t see what the source leaves out."}
                />
              )}
              <Row state={approved ? "ok" : "fail"} title="Author approval">
                <label className="mt-1.5 flex items-start gap-2 text-[12.5px] leading-5 text-lx-ink">
                  <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="mt-0.5 size-3.5 accent-[#4A48C4]" />
                  I’ve reviewed this brochure and approve it for anyone with the link.
                </label>
              </Row>
            </ul>
            {target?.kind === "new" && (
              <div>
                <label htmlFor="release-note" className="text-[12.5px] font-medium text-lx-ink">
                  Version note
                </label>
                <input
                  id="release-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Shorter overview for the CEO"
                  className="mt-1 h-9 w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink placeholder:text-lx-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
