"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Link2,
  Loader2,
  Lock,
  QrCode as QrIcon,
  Rocket,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import * as React from "react";
import { PageHeader, Pill, RoleChip, Section } from "@/components/sim/ui";
import {
  BROCHURE_ID,
  DATES,
  DOC_ID,
  FRICTION_FINDINGS,
  ROLE_LABEL,
  fmtDate,
  fmtDateTime,
} from "@/lib/sim/seed";
import { useBrochureVersions, useFindingStatus, useLiveVersion, usePublishSettings, useSimHydrated, useSimStore, useStudioPages } from "@/lib/sim/store";
import type { PublishSettings, StakeholderRoleId } from "@/lib/sim/types";
import { DEFAULT_LANGUAGES } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCopy, useOrigin } from "../hooks";
import { brochureMeta } from "../lib/brochure-meta";
import { factsAcrossVersions } from "../lib/diff";
import { Btn, Switch } from "../ui";
import { countLocked, lockedChanges, unsupportedBlocks } from "./checklist";
import { QrCode, qrSvgMarkup } from "./QrCode";

type CheckState = "ok" | "warn" | "fail";

function CheckRow({
  state,
  title,
  detail,
  children,
  action,
}: {
  state: CheckState;
  title: React.ReactNode;
  detail?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const Icon = state === "ok" ? CheckCircle2 : state === "warn" ? AlertTriangle : XCircle;
  return (
    <li className="flex gap-3 px-5 py-3.5">
      <Icon
        aria-label={state === "ok" ? "Passed" : state === "warn" ? "Needs attention" : "Blocking"}
        className={cn("mt-0.5 size-4 shrink-0", state === "ok" ? "text-emerald-700" : state === "warn" ? "text-amber-600" : "text-lx-accent-ink")}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="text-[13.5px] font-medium text-lx-ink">{title}</p>
          {action}
        </div>
        {detail && <p className="mt-0.5 text-[12.5px] leading-5 text-lx-muted">{detail}</p>}
        {children}
      </div>
    </li>
  );
}

const EXPIRY_OPTIONS: { value: "never" | "30d" | "quote"; label: string }[] = [
  { value: "never", label: "No expiry" },
  { value: "30d", label: "30 days from publishing" },
  { value: "quote", label: `When the quote expires (${fmtDate(DATES.linkExpires)})` },
];

const LANG_NATIVE: Record<string, string> = { en: "English", ml: "മലയാളം", ta: "தமிழ்", hi: "हिन्दी" };

export function PublishScreen({ brochureId }: { brochureId: string }) {
  const hydrated = useSimHydrated();
  const reduced = useReducedMotion();
  const origin = useOrigin();
  const { copied, copy } = useCopy();
  const settings = usePublishSettings(brochureId);
  const update = useSimStore((s) => s.updatePublishSettings);
  const ensureDraft = useSimStore((s) => s.ensureDraft);
  const saveVersion = useSimStore((s) => s.saveVersion);
  const publishVersion = useSimStore((s) => s.publishVersion);
  const versions = useBrochureVersions(brochureId);
  const liveOrLatest = useLiveVersion(brochureId);
  const meta = brochureMeta(brochureId);
  const isNorthwind = brochureId === BROCHURE_ID;
  // ZenoHosp brochures start unpublished (liveVersion 0): there is no live version yet.
  const live = settings.liveVersion > 0 ? liveOrLatest : undefined;
  const latestVersion = versions[versions.length - 1];
  const { pages: candidate, isDraft, basedOnVersion } = useStudioPages(brochureId);
  const findingStatus = useFindingStatus();
  const draftEdits = useSimStore((s) => s.drafts[brochureId]?.edits ?? null);

  const [authorApproved, setAuthorApproved] = React.useState(false);
  const [lockedApproved, setLockedApproved] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [qrRole, setQrRole] = React.useState<StakeholderRoleId | "all">("all");
  const [phase, setPhase] = React.useState<{ kind: "idle" } | { kind: "publishing"; step: number } | { kind: "done"; version: number }>({ kind: "idle" });

  const nextVersion = (versions[versions.length - 1]?.version ?? 0) + 1;
  const livePages = live?.pages ?? [];
  const unsupported = unsupportedBlocks(candidate);
  const locked = lockedChanges(livePages, candidate);
  const lockedTotal = countLocked(candidate);
  const facts = live ? factsAcrossVersions(livePages, candidate) : [];
  const openFindings = FRICTION_FINDINGS.filter(
    (f) => isNorthwind && findingStatus(f.id) === "open" && !(f.resolvedInVersion !== undefined && f.resolvedInVersion <= (basedOnVersion || live?.version || 0)),
  );
  const aiEdits = (draftEdits ?? []).filter((e) => e.summary.startsWith("AI edit")).length;
  const hasChanges = isDraft && (draftEdits?.length ?? 0) > 0;
  const releaseAsIs = !live && !hasChanges && !!latestVersion;
  const target = releaseAsIs ? latestVersion!.version : nextVersion;

  const blocking = !authorApproved || (locked.length > 0 && !lockedApproved);
  const shareUrl = (path: string) => `${origin}${path}`;
  const qrPath = qrRole === "all" ? settings.sharePath : (settings.roleEntryLinks.find((l) => l.role === qrRole)?.path ?? settings.sharePath);

  const set = (patch: Partial<PublishSettings>) => update(brochureId, patch);
  const expiryValue = settings.expiresAt === null ? "never" : settings.expiresAt === DATES.linkExpires ? "quote" : "30d";

  const publish = async () => {
    if (blocking || phase.kind === "publishing") return;
    const stepMs = reduced ? 0 : 520;
    for (let step = 0; step < 3; step++) {
      setPhase({ kind: "publishing", step });
      await new Promise((r) => setTimeout(r, stepMs));
    }
    // Never published and nothing edited: release the latest version as is.
    if (releaseAsIs && latestVersion) {
      publishVersion(brochureId, latestVersion.version);
      setPhase({ kind: "done", version: latestVersion.version });
      setAuthorApproved(false);
      setLockedApproved(false);
      return;
    }
    ensureDraft(brochureId);
    const label = `v${nextVersion} — ${reason.trim() || (hasChanges ? "Edited in Studio" : "Republished")}`;
    const v = saveVersion(brochureId, label);
    if (v === null) return setPhase({ kind: "idle" });
    publishVersion(brochureId, v);
    setPhase({ kind: "done", version: v });
    setAuthorApproved(false);
    setLockedApproved(false);
  };

  const downloadQr = () => {
    const blob = new Blob([qrSvgMarkup(shareUrl(qrPath))], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `less-${brochureId}-${qrRole}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const STEPS = ["Validating facts and locked content", releaseAsIs ? `Freezing v${target}` : `Snapshotting v${target}`, `Pointing ${settings.sharePath} to v${target}`];

  return (
    <div>
      <PageHeader
        eyebrow="Publish"
        title="Review & publish"
        description="One live link for every stakeholder. Check evidence and locked content, set access, then publish a new version. Readers on the old link get the new version on their next visit."
        meta={
          hydrated && !live ? (
            <>
              <Pill>Not published yet</Pill>
              <span>{isDraft ? `Draft based on v${basedOnVersion}` : `v${latestVersion?.version ?? 1} ready to release`}</span>
            </>
          ) : hydrated && live ? (
            <>
              <Pill tone="success">Live · v{live.version}</Pill>
              <span>Published {live.publishedAt ? fmtDateTime(live.publishedAt) : "—"}</span>
              <span aria-hidden>·</span>
              <span>{isDraft ? `Draft based on v${basedOnVersion}` : "No unpublished draft"}</span>
            </>
          ) : null
        }
        actions={
          live ? (
            <Btn variant="outline" size="md" onClick={() => window.open(settings.sharePath, "_blank", "noopener")}>
              Open live reader <ArrowUpRight aria-hidden />
            </Btn>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {/* ---------------------------------------------------------------- checklist */}
          <Section title="Pre-publish checklist" description={live ? `Comparing ${isDraft ? "your draft" : `v${basedOnVersion}`} with live v${live.version}.` : `First release: reviewing ${isDraft ? "your draft" : `v${basedOnVersion}`}.`} flush>
            <ul className="divide-y divide-lx-line">
              <CheckRow
                state={unsupported.length ? "warn" : "ok"}
                title={unsupported.length ? `${unsupported.length} claim${unsupported.length > 1 ? "s" : ""} without source evidence` : "Every claim links to source evidence"}
                detail={unsupported.length ? "Readers will see these without citations. Link a source passage or rephrase as a recommendation." : isNorthwind ? "All factual blocks cite the proposal or the author addendum." : `All factual blocks cite ${meta?.sourceFilename ?? "the source"}.`}
                action={
                  unsupported.length ? (
                    <Link href={`/app/brochures/${brochureId}/studio`} className="text-[12.5px] font-medium text-lx-accent-ink hover:underline">
                      Fix in Studio
                    </Link>
                  ) : null
                }
              >
                {unsupported.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {unsupported.slice(0, 4).map((u) => (
                      <li key={u.blockId} className="truncate text-[12px] text-lx-ink/80">
                        <span className="text-lx-muted">{u.pageTitle} · </span>
                        {u.label}
                      </li>
                    ))}
                  </ul>
                )}
              </CheckRow>

              <CheckRow
                state={locked.length === 0 ? "ok" : lockedApproved ? "warn" : "fail"}
                title={lockedTotal === 0 && locked.length === 0 ? "No locked blocks" : locked.length === 0 ? `${lockedTotal} locked blocks intact` : `${locked.length} locked block${locked.length > 1 ? "s" : ""} changed`}
                detail={
                  lockedTotal === 0 && locked.length === 0
                    ? "Nothing in this brochure is locked for approval."
                    : locked.length === 0
                    ? "Pricing, terms and committed dates match the approved live version."
                    : "Approved pricing or terms were edited after an author unlock. Confirm Finance/Legal approval to publish."
                }
              >
                {locked.length > 0 && (
                  <>
                    <ul className="mt-2 space-y-1">
                      {locked.map((l) => (
                        <li key={l.blockId} className="flex items-center gap-1.5 text-[12px] text-lx-ink/80">
                          <Lock className="size-3 shrink-0 text-amber-700" aria-hidden />
                          <span className="truncate">
                            <span className="text-lx-muted">{l.pageTitle} · </span>
                            {l.label}
                          </span>
                          <Pill className="shrink-0">{l.kind}</Pill>
                        </li>
                      ))}
                    </ul>
                    <label className="mt-2.5 flex items-start gap-2 text-[12.5px] leading-5 text-lx-ink">
                      <input type="checkbox" checked={lockedApproved} onChange={(e) => setLockedApproved(e.target.checked)} className="mt-0.5 size-3.5 accent-[#C23A14]" />
                      Finance and Legal have approved these changes.
                    </label>
                  </>
                )}
              </CheckRow>

              <CheckRow
                state={facts.length ? "warn" : "ok"}
                title={!live ? "First release: no live version to compare" : facts.length ? `Facts changed vs v${live.version}: ${facts.length}` : `No numbers changed vs v${live.version}`}
                detail={!live ? "Every number in this version comes from the source document." : facts.length ? "Numbers, amounts or dates differ from the live version. Review them before readers see them." : "Prices, quantities and dates are identical to the live version."}
              >
                {facts.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {facts.slice(0, 5).map((f) => (
                      <li key={f.blockId + f.kind} className="text-[12px] text-lx-ink/80">
                        <span className="text-lx-muted">{f.pageTitle} · </span>
                        {f.before.length > 0 && <del className="text-[#8e1d12]">{f.before.join(", ")}</del>}
                        {f.before.length > 0 && f.after.length > 0 && " → "}
                        {f.after.length > 0 && <ins className="text-emerald-800 no-underline">{f.after.join(", ")}</ins>}
                      </li>
                    ))}
                  </ul>
                )}
              </CheckRow>

              <CheckRow
                state={openFindings.length ? "warn" : "ok"}
                title={openFindings.length ? `${openFindings.length} open Furrow finding${openFindings.length > 1 ? "s" : ""}` : "No open friction findings"}
                detail={openFindings.length ? "Not blocking. These passages may slow readers down." : "Every source friction finding is resolved or dismissed."}
                action={
                  openFindings.length ? (
                    <Link href={`/app/documents/${DOC_ID}/friction`} className="text-[12.5px] font-medium text-lx-accent-ink hover:underline">
                      Review in Furrow
                    </Link>
                  ) : null
                }
              >
                {openFindings.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {openFindings.slice(0, 3).map((f) => (
                      <li key={f.id} className="flex items-center justify-between gap-2 text-[12px] text-lx-ink/80">
                        <span className="truncate">{f.title}</span>
                        <Link href={`/app/brochures/${brochureId}/studio?finding=${f.id}`} className="shrink-0 text-[11.5px] text-lx-accent-ink hover:underline">
                          Fix with AI edit
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CheckRow>

              <CheckRow
                state={authorApproved ? "ok" : "fail"}
                title="Author approval"
                detail={
                  aiEdits > 0
                    ? `${aiEdits} AI edit${aiEdits > 1 ? "s were" : " was"} applied in this draft, each approved individually.`
                    : "Required for every publish (blueprint §8.4)."
                }
              >
                <label className="mt-2 flex items-start gap-2 text-[12.5px] leading-5 text-lx-ink">
                  <input
                    type="checkbox"
                    checked={authorApproved}
                    onChange={(e) => setAuthorApproved(e.target.checked)}
                    className="mt-0.5 size-3.5 accent-[#C23A14]"
                  />
                  I&apos;ve reviewed this version and approve it for {settings.anonymousAccess ? "anyone with the link" : "invited readers"}.
                </label>
              </CheckRow>
            </ul>
          </Section>

          {/* ---------------------------------------------------------------- distribution */}
          <Section title="Links" description="Send one link to everyone, or a role entry link so a reader starts on their path.">
            <div className="space-y-4">
              <div>
                <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Live link</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-lx-line bg-lx-canvas/60 px-3 py-2">
                    <Globe2 className="size-4 shrink-0 text-lx-muted" aria-hidden />
                    <code className="min-w-0 truncate font-mono text-[13px] text-lx-ink">{shareUrl(settings.sharePath)}</code>
                  </div>
                  <div className="flex gap-2">
                    <Btn variant="primary" size="lg" className="flex-1 sm:flex-none" onClick={() => copy("live", shareUrl(settings.sharePath))}>
                      {copied === "live" ? <Check aria-hidden /> : <Copy aria-hidden />} {copied === "live" ? "Copied" : "Copy link"}
                    </Btn>
                    <a href={settings.sharePath} target="_blank" rel="noopener" className="inline-flex h-10 items-center rounded-md border border-lx-line bg-white px-3 text-lx-ink hover:bg-lx-canvas" aria-label="Open live link">
                      <ExternalLink className="size-4" aria-hidden />
                    </a>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Role entry links</p>
                <ul className="divide-y divide-lx-line overflow-hidden rounded-lg border border-lx-line">
                  {settings.roleEntryLinks.map((l) => (
                    <li key={l.role} className="flex items-center gap-3 px-3 py-2">
                      <span className="w-[104px] shrink-0 sm:w-[124px]">
                        <RoleChip role={l.role} size="xs" label={l.role === "pm" ? "PM" : undefined} />
                      </span>
                      <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-lx-ink/85">
                        <span className="hidden sm:inline">{settings.sharePath}</span>
                        {l.path.slice(settings.sharePath.length)}
                      </code>
                      <Btn
                        variant="ghost"
                        size="sm"
                        onClick={() => copy(l.role, shareUrl(l.path))}
                        aria-label={`Copy ${l.label} link`}
                        className="shrink-0"
                      >
                        {copied === l.role ? <Check aria-hidden /> : <Copy aria-hidden />}
                        <span className="hidden sm:inline">{copied === l.role ? "Copied" : "Copy"}</span>
                      </Btn>
                      <Btn
                        variant={qrRole === l.role ? "subtle" : "ghost"}
                        size="sm"
                        aria-pressed={qrRole === l.role}
                        onClick={() => setQrRole(qrRole === l.role ? "all" : l.role)}
                        aria-label={`Show QR code for ${l.label}`}
                        className="shrink-0"
                      >
                        <QrIcon aria-hidden />
                      </Btn>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Section>

          {/* ---------------------------------------------------------------- access */}
          <Section title="Access & privacy" description="Applies to the live link and every role entry link.">
            <div className="space-y-5">
              <Switch
                id="pub-anon"
                checked={settings.anonymousAccess}
                onChange={(v) => set({ anonymousAccess: v, requireEmail: v ? false : settings.requireEmail })}
                label="Anonymous access"
                description="Readers open the brochure without an account. Turn off to ask for a work email first."
              />
              <Switch
                id="pub-voice"
                checked={settings.allowVoice}
                onChange={(v) => set({ allowVoice: v })}
                label="Voice questions"
                description="Readers can ask about a page by voice. Audio is transcribed locally and not stored."
              />
              <Switch
                id="pub-unresolved"
                checked={settings.shareUnresolvedWithAuthor}
                onChange={(v) => set({ shareUnresolvedWithAuthor: v })}
                label="Send unresolved questions to the author"
                description="When the source can't answer, the question appears in Analytics for follow-up."
              />

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="pub-expiry" className="text-[13.5px] font-medium text-lx-ink">
                    Link expiry
                  </label>
                  <select
                    id="pub-expiry"
                    value={expiryValue}
                    onChange={(e) => {
                      const v = e.target.value;
                      set({
                        expiresAt: v === "never" ? null : v === "quote" ? DATES.linkExpires : new Date(Date.now() + 30 * 864e5).toISOString(),
                      });
                    }}
                    className="mt-1.5 h-9 w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
                  >
                    {EXPIRY_OPTIONS.filter((o) => isNorthwind || o.value !== "quote").map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[12px] text-lx-muted">{settings.expiresAt ? `Expires ${fmtDate(settings.expiresAt)}` : "Never expires"}</p>
                </div>

                <fieldset>
                  <legend className="text-[13.5px] font-medium text-lx-ink">Reader languages</legend>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {DEFAULT_LANGUAGES.map((l) => {
                      const on = settings.languages.includes(l.code);
                      const required = l.code === "en";
                      return (
                        <label
                          key={l.code}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-[12.5px]",
                            on ? "border-[#e6d6b8] bg-lx-cream/60 text-lx-ink" : "border-lx-line bg-white text-lx-muted",
                            required && "cursor-default",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={required}
                            onChange={(e) =>
                              set({ languages: e.target.checked ? [...settings.languages, l.code] : settings.languages.filter((c) => c !== l.code) })
                            }
                            className="size-3.5 accent-[#1e1914]"
                          />
                          <span>
                            {l.name} <span className="text-lx-muted">{l.code !== "en" ? LANG_NATIVE[l.code] : ""}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              <fieldset>
                <legend className="text-[13.5px] font-medium text-lx-ink">Reading analytics</legend>
                <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Reading analytics">
                  {(
                    [
                      ["off", "Off"],
                      ["anonymous", "Anonymous"],
                      ["pseudonymous", "Pseudonymous (role only)"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={settings.analytics === v}
                      onClick={() => set({ analytics: v })}
                      className={cn(
                        "rounded-md border px-2.5 py-1.5 text-[12.5px] font-medium",
                        settings.analytics === v ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line bg-white text-lx-ink hover:bg-lx-canvas",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mt-3 rounded-lg border border-dashed border-[#e6d6b8] bg-lx-canvas/60 px-3.5 py-3">
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">Consent notice readers see</p>
                  <p className="mt-1 text-[13px] leading-5 text-lx-ink">
                    {settings.analytics === "off"
                      ? "No reading activity is recorded."
                      : `${meta?.company ?? "The author"} records ${settings.analytics === "anonymous" ? "anonymous" : "role-level"} reading activity (pages viewed, questions asked) to improve this ${isNorthwind ? "proposal" : "brochure"}. No account or personal details are collected${settings.analytics === "pseudonymous" ? "; only the role you choose is stored" : ""}.`}
                  </p>
                </div>
              </fieldset>
            </div>
          </Section>
        </div>

        {/* ---------------------------------------------------------------- publish + QR */}
        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <Section title={phase.kind === "done" ? "Published" : `Publish v${target}`}>
            <AnimatePresence mode="wait" initial={false}>
              {phase.kind === "done" ? (
                <motion.div
                  key="done"
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                  role="status"
                >
                  <div className="flex items-center gap-2.5">
                    <motion.span
                      initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 420, damping: 22 }}
                      className="grid size-9 place-items-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    >
                      <Check className="size-5" aria-hidden />
                    </motion.span>
                    <div>
                      <p className="text-[14px] font-semibold text-lx-ink">v{phase.version} is live</p>
                      <p className="text-[12.5px] text-lx-muted">{settings.sharePath} now serves v{phase.version}.</p>
                    </div>
                  </div>
                  <a
                    href={settings.sharePath}
                    target="_blank"
                    rel="noopener"
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-lx-ink text-[13.5px] font-medium text-white hover:bg-lx-ink/90"
                  >
                    Open the live reader <ArrowUpRight className="size-4" aria-hidden />
                  </a>
                  <div className="flex gap-2">
                    <Btn variant="outline" className="flex-1" onClick={() => copy("live", shareUrl(settings.sharePath))}>
                      {copied === "live" ? <Check aria-hidden /> : <Link2 aria-hidden />} Copy link
                    </Btn>
                    <Link href={`/app/brochures/${brochureId}/versions`} className="inline-flex h-8 flex-1 items-center justify-center rounded-md border border-lx-line bg-white text-[13px] font-medium text-lx-ink hover:bg-lx-canvas">
                      Versions
                    </Link>
                  </div>
                  <button type="button" onClick={() => setPhase({ kind: "idle" })} className="text-[12px] text-lx-muted underline-offset-2 hover:underline">
                    Back to checklist
                  </button>
                </motion.div>
              ) : phase.kind === "publishing" ? (
                <motion.ol key="publishing" className="space-y-2.5" aria-live="polite">
                  {STEPS.map((s, i) => (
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
                  <p className="text-[12.5px] leading-5 text-lx-muted">
                    {hasChanges ? (
                      <>
                        {draftEdits?.length} change{draftEdits?.length === 1 ? "" : "s"} since v{basedOnVersion}. Publishing replaces v{live?.version} at{" "}
                        <code className="font-mono text-lx-ink">{settings.sharePath}</code>.
                      </>
                    ) : (
                      releaseAsIs ? (
                      <>
                        v{target} goes live at <code className="font-mono text-lx-ink">{settings.sharePath}</code> for the first time.
                      </>
                    ) : (
                      <>No draft changes. Publishing snapshots v{live?.version} as v{nextVersion} with the settings on this page.</>
                    )
                    )}
                  </p>
                  <div>
                    <label htmlFor="pub-reason" className="text-[12.5px] font-medium text-lx-ink">
                      Reason for this version
                    </label>
                    <input
                      id="pub-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Clarified implementation scope"
                      className="mt-1 h-9 w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink placeholder:text-lx-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={publish}
                    disabled={blocking || !hydrated}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-lx-accent-ink text-[14px] font-medium text-white transition-colors hover:bg-[#a8320f] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Rocket className="size-4" aria-hidden /> Publish v{target}
                  </button>
                  {blocking && (
                    <p className="flex items-center gap-1.5 text-[12px] text-lx-muted">
                      <ShieldCheck className="size-3.5" aria-hidden />
                      {!authorApproved ? "Author approval is required." : "Confirm approval for locked changes."}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </Section>

          <Section
            title="QR code"
            description={qrRole === "all" ? "Live link — for print, events and WhatsApp." : `${ROLE_LABEL[qrRole]} entry link.`}
            actions={
              <Btn variant="ghost" size="sm" onClick={downloadQr} aria-label="Download QR code as SVG">
                <Download aria-hidden /> SVG
              </Btn>
            }
          >
            <div className="flex flex-col items-center gap-3">
              <div className="rounded-lg border border-lx-line bg-white p-2">
                {origin ? <QrCode value={shareUrl(qrPath)} size={176} label={`QR code for ${shareUrl(qrPath)}`} /> : <div className="size-[176px]" />}
              </div>
              <code className="max-w-full truncate font-mono text-[11.5px] text-lx-muted">{qrPath}</code>
              <div className="flex flex-wrap justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setQrRole("all")}
                  aria-pressed={qrRole === "all"}
                  className={cn("rounded-full border px-2 py-0.5 text-[11.5px]", qrRole === "all" ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line text-lx-muted hover:text-lx-ink")}
                >
                  Live link
                </button>
                {settings.roleEntryLinks.map((l) => (
                  <button
                    key={l.role}
                    type="button"
                    onClick={() => setQrRole(l.role)}
                    aria-pressed={qrRole === l.role}
                    className={cn("rounded-full border px-2 py-0.5 text-[11.5px]", qrRole === l.role ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line text-lx-muted hover:text-lx-ink")}
                  >
                    {l.role === "pm" ? "PM" : ROLE_LABEL[l.role]}
                  </button>
                ))}
              </div>
            </div>
          </Section>
        </aside>
      </div>
    </div>
  );
}
