"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  Globe2,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  QrCode,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Users,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { useReduceMotion } from "@/components/home/motion";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { getMailStatus, type MailStatus, type SendResult, sendStakeholderEmails } from "@/lib/mail/actions";
import { draftEmail, type EmailDraft, isEmail, keyFigures, pagesForRole, parseEmails, SUGGESTION_STYLES, type SuggestionStyle, textToHtml } from "@/lib/mail/suggest";
import { AUTHOR, BUYER, DATES, fmtDate, roleFromLabel } from "@/lib/sim/seed";
import { useBrochureVersions, usePublishSettings, useSimStore, useStudioPages } from "@/lib/sim/store";
import type { DistributionSettings, PublishSettings } from "@/lib/sim/types";
import { DEFAULT_LANGUAGES, type Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCopy, useOrigin } from "../hooks";
import { brochureMeta } from "../lib/brochure-meta";
import { Btn, btn, Switch, TabPanel, Tabs } from "../ui";

export const DEFAULT_DISTRIBUTION: DistributionSettings = {
  destination: "public",
  access: "anyone",
  allowedEmails: [],
  passwordProtected: false,
  password: "",
  disableDownload: false,
  disablePrint: false,
  personalisedJourneys: true,
  contextualChat: true,
  includeLatestApproved: true,
  keepPreviousInternal: true,
};

type Tab = "email" | "settings";
type Phase =
  | { kind: "idle" }
  | { kind: "publishing"; step: number; steps: string[] }
  | { kind: "done"; version: number; published: boolean; results: SendResult[] | null; sendError: string | null };

interface Recipient {
  to: string;
  style: SuggestionStyle;
  /** Author's own subject/body; undefined while the suggestion is used. */
  subject?: string;
  text?: string;
}

const input =
  "h-9 w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink placeholder:text-lx-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25";

function Group({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-b border-lx-line px-6 py-5 last:border-b-0">
      <div>
        <h3 className="text-[14px] font-semibold text-lx-ink">{title}</h3>
        {description && <p className="mt-0.5 text-[12.5px] leading-5 text-lx-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Choice<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint: string; icon: React.ReactNode }[];
}) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25",
              on ? "border-lx-ink bg-lx-cream/50" : "border-lx-line bg-white hover:border-[#e6d6b8]",
            )}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-lx-ink [&_svg]:size-3.5">
              {o.icon}
              {o.label}
            </span>
            <span className="text-[11.5px] leading-4 text-lx-muted">{o.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Publish drawer (brochure folder → Publish): email every stakeholder with a draft suggested from
 * the brochure's content (sent through Twilio SendGrid), set distribution and reader options, then
 * publish. The success state shows the live URL, copy, preview and sharing options.
 */
export function PublishDrawer({ brochureId, open, onOpenChange }: { brochureId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const meta = brochureMeta(brochureId);
  const reduced = useReduceMotion();
  const origin = useOrigin();
  const { copied, copy } = useCopy();
  const settings = usePublishSettings(brochureId);
  const versions = useBrochureVersions(brochureId);
  const { pages, isDraft } = useStudioPages(brochureId);
  const draft = useSimStore((s) => s.drafts[brochureId]);
  const update = useSimStore((s) => s.updatePublishSettings);
  const saveVersion = useSimStore((s) => s.saveVersion);
  const publishVersion = useSimStore((s) => s.publishVersion);
  const discardDraft = useSimStore((s) => s.discardDraft);

  const dist = settings.distribution ?? DEFAULT_DISTRIBUTION;
  const roles = meta?.roleOptions ?? [];
  const isNorthwind = !!meta?.isNorthwind;
  const senderDefault = isNorthwind ? AUTHOR.name : (meta?.company ?? "");

  const [tab, setTab] = React.useState<Tab>("email");
  const [approved, setApproved] = React.useState(false);
  const [phase, setPhase] = React.useState<Phase>({ kind: "idle" });
  const [mail, setMail] = React.useState<MailStatus | null>(null);
  const [fromName, setFromName] = React.useState("");
  const [replyTo, setReplyTo] = React.useState("");
  const [cc, setCc] = React.useState("");
  const [recipients, setRecipients] = React.useState<Record<string, Recipient>>({});
  const [allowed, setAllowed] = React.useState("");

  // Reset each time the drawer opens (adjusting state during render).
  const [wasOpen, setWasOpen] = React.useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setTab("email");
      setApproved(false);
      setPhase({ kind: "idle" });
      setCc("");
      setReplyTo("");
      setFromName("");
      setRecipients(Object.fromEntries(roles.map((r) => [r, { to: "", style: "concise" as SuggestionStyle }])));
      setAllowed(dist.allowedEmails.join(", "));
    }
  }

  React.useEffect(() => {
    if (!open) return;
    let live = true;
    getMailStatus().then(
      (s) => live && setMail(s),
      () => live && setMail({ configured: false, from: null, fromName: null }),
    );
    return () => {
      live = false;
    };
  }, [open]);

  // ------------------------------------------------------------ what gets published
  const latest = versions[versions.length - 1];
  const liveVersion = settings.liveVersion;
  const changed = isDraft && !!draft && JSON.stringify(draft.pages) !== JSON.stringify(latest?.pages ?? []);
  const nextVersion = (latest?.version ?? 0) + 1;
  const target: { kind: "new" | "existing"; version: number } | null =
    changed && dist.includeLatestApproved
      ? { kind: "new", version: nextVersion }
      : latest && latest.version !== liveVersion
        ? { kind: "existing", version: latest.version }
        : null;
  const contentPages: Page[] = target?.kind === "new" ? pages : (latest?.pages ?? pages);
  const versionAfter = target?.version ?? liveVersion;

  // ------------------------------------------------------------ settings
  const setDist = (patch: Partial<DistributionSettings>, extra: Partial<PublishSettings> = {}) =>
    update(brochureId, { ...extra, distribution: { ...dist, ...patch } });
  const multilingual = settings.languages.length > 1;
  const expiryValue = settings.expiresAt === null ? "never" : settings.expiresAt === DATES.linkExpires ? "quote" : "30d";

  // ------------------------------------------------------------ email
  const shareUrl = `${origin}${settings.sharePath}`;
  const linkFor = (role: string) => {
    const id = roleFromLabel(role);
    const entry = id ? settings.roleEntryLinks.find((l) => l.role === id) : undefined;
    return `${origin}${entry?.path ?? settings.sharePath}`;
  };
  const brochureTitle = meta?.title ?? "Brochure";
  const suggestionFor = (role: string, r: Recipient): EmailDraft =>
    draftEmail(r.style, {
      brochureTitle,
      company: meta?.company ?? "",
      recipientOrg: isNorthwind ? BUYER : undefined,
      role,
      pages: contentPages,
      link: linkFor(role),
      senderName: fromName.trim() || mail?.fromName || senderDefault,
      recipientEmail: parseEmails(r.to)[0],
    });
  const messageFor = (role: string, r: Recipient): EmailDraft => {
    const s = suggestionFor(role, r);
    return { subject: r.subject ?? s.subject, text: r.text ?? s.text };
  };
  const setRecipient = (role: string, patch: Partial<Recipient>) =>
    setRecipients((all) => ({ ...all, [role]: { ...(all[role] ?? { to: "", style: "concise" }), ...patch } }));

  const ccList = parseEmails(cc);
  const active = roles.filter((r) => parseEmails(recipients[r]?.to ?? "").length > 0);
  const badAddress = [
    ...ccList,
    ...(replyTo.trim() ? [replyTo.trim()] : []),
    ...active.flatMap((r) => parseEmails(recipients[r]!.to)),
  ].find((e) => !isEmail(e));
  const allowedList = parseEmails(allowed);
  const badAllowed = dist.access === "emails" ? allowedList.find((e) => !isEmail(e)) : undefined;

  // ------------------------------------------------------------ publish
  const busy = phase.kind === "publishing";
  const canSend = active.length > 0 && !badAddress;
  const blocking = busy || !!badAddress || !!badAllowed || (target ? !approved : !canSend);
  const primaryLabel = target ? `Publish brochure${active.length ? ` & email ${active.length}` : ""}` : active.length ? `Email ${active.length} stakeholder${active.length > 1 ? "s" : ""}` : "Nothing to publish";

  const publish = async () => {
    if (blocking) return;
    if (dist.access === "emails") setDist({ allowedEmails: allowedList });
    const steps = [
      ...(target
        ? [
            "Checking evidence and locked content",
            target.kind === "new" ? `Saving the draft as v${target.version}` : `Freezing v${target.version}`,
            `Pointing ${settings.sharePath} to v${target.version}`,
          ]
        : []),
      ...(active.length && mail?.configured ? [`Emailing ${active.length} stakeholder${active.length > 1 ? "s" : ""} via Twilio SendGrid`] : []),
    ];
    const stepMs = reduced ? 0 : 420;
    let version = liveVersion;
    let step = 0;
    if (target) {
      for (; step < 3; step++) {
        setPhase({ kind: "publishing", step, steps });
        await new Promise((r) => setTimeout(r, stepMs));
      }
      let v: number | null = target.version;
      if (target.kind === "new") v = saveVersion(brochureId, `v${target.version} — Published from the brochure folder`);
      // Opened in edit mode but nothing changed: drop the empty draft. A real draft left out on purpose stays.
      else if (isDraft && !changed) discardDraft(brochureId);
      if (v === null) return setPhase({ kind: "idle" });
      publishVersion(brochureId, v);
      version = v;
    }

    let results: SendResult[] | null = null;
    let sendError: string | null = null;
    if (active.length) {
      setPhase({ kind: "publishing", step, steps });
      try {
        const res = await sendStakeholderEmails({
          fromName: fromName.trim() || undefined,
          replyTo: replyTo.trim() || undefined,
          cc: ccList,
          messages: active.map((role) => {
            const m = messageFor(role, recipients[role]!);
            return { id: role, to: parseEmails(recipients[role]!.to), subject: m.subject, text: m.text, html: textToHtml(m.text) };
          }),
        });
        results = res.results;
      } catch (e) {
        sendError = e instanceof Error ? e.message : "Emails could not be sent.";
      }
    }
    setPhase({ kind: "done", version, published: !!target, results, sendError });
  };

  const retrySend = () => {
    setPhase({ kind: "idle" });
    setTab("email");
  };

  const embedCode = `<iframe src="${shareUrl}" title="${brochureTitle.replace(/"/g, "&quot;")}" width="100%" height="720" style="border:0;border-radius:12px" loading="lazy"></iframe>`;

  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <SheetContent side="right" hideClose className="w-full max-w-[680px] bg-white p-0 text-lx-ink sm:max-w-[680px]">
        {/* ------------------------------------------------ header */}
        <header className="flex items-start gap-3 border-b border-lx-line px-6 py-4">
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-[17px] font-semibold">{phase.kind === "done"
                ? phase.published
                  ? "Your brochure is live"
                  : phase.results?.every((r) => r.ok)
                    ? "Sent to stakeholders"
                    : "Emails not sent"
                : "Publish your brochure"}</SheetTitle>
            <SheetDescription className="mt-0.5 truncate text-[12.5px] text-lx-muted">
              {brochureTitle} · {target ? `publishing as v${target.version}` : liveVersion ? `v${liveVersion} is live` : "not published yet"}
            </SheetDescription>
          </div>
          <button
            type="button"
            onClick={() => !busy && onOpenChange(false)}
            className="rounded-md p-1.5 text-lx-muted hover:bg-lx-cream/70 hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden />
          </button>
        </header>

        {phase.kind === "done" ? (
          <DoneView
            phase={phase}
            shareUrl={shareUrl}
            sharePath={settings.sharePath}
            brochureId={brochureId}
            brochureTitle={brochureTitle}
            embed={dist.destination === "embed" ? embedCode : null}
            copied={copied}
            copy={copy}
            onRetry={retrySend}
            onClose={() => onOpenChange(false)}
          />
        ) : phase.kind === "publishing" ? (
          <ol className="flex-1 space-y-3 px-6 py-6" aria-live="polite">
            {phase.steps.map((s, i) => (
              <li key={s} className="flex items-center gap-2.5 text-[13.5px]">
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
          </ol>
        ) : (
          <>
            <Tabs
              idBase="pubdrawer"
              label="Publish options"
              value={tab}
              onChange={setTab}
              className="px-4"
              items={[
                { value: "email", label: "Email stakeholders", badge: active.length ? <span className="rounded-full bg-lx-ink px-1.5 text-[10.5px] text-white">{active.length}</span> : undefined },
                { value: "settings", label: "Publish settings" },
              ]}
            />
            <div className="min-h-0 flex-1 overflow-y-auto">
              {/* ------------------------------------------------ email */}
              <TabPanel idBase="pubdrawer" value="email" className={tab === "email" ? "" : "hidden"}>
                <MailSetupNote mail={mail} />
                <Group title="Message details" description="From, reply-to and CC apply to every stakeholder email.">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="mail-from-name" className="text-[12.5px] font-medium">
                        From
                      </label>
                      <input id="mail-from-name" value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder={mail?.fromName || senderDefault || "Your name"} className={cn(input, "mt-1")} />
                      <p className="mt-1 truncate text-[11.5px] text-lx-muted">
                        {mail?.from ? <>Sent from &lt;{mail.from}&gt;</> : "Sender address comes from MAIL_FROM"}
                      </p>
                    </div>
                    <div>
                      <label htmlFor="mail-reply" className="text-[12.5px] font-medium">
                        Reply-to <span className="font-normal text-lx-muted">(optional)</span>
                      </label>
                      <input id="mail-reply" type="email" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} placeholder="you@company.com" className={cn(input, "mt-1")} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="mail-cc" className="text-[12.5px] font-medium">
                      CC <span className="font-normal text-lx-muted">(optional, comma-separated)</span>
                    </label>
                    <input id="mail-cc" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="account-lead@company.com" className={cn(input, "mt-1")} />
                  </div>
                </Group>

                <Group
                  title="Stakeholders"
                  description={`Add each stakeholder’s email. Every email gets a draft written from the brochure’s sections${roles.length > 1 ? " and figures for that role, plus their role entry link" : " and figures"}. Edit anything before publishing.`}
                >
                  {roles.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-lx-muted">
                      Style for everyone:
                      {SUGGESTION_STYLES.map((s) => (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => setRecipients((all) => Object.fromEntries(Object.entries(all).map(([k, r]) => [k, { ...r, style: s.value, subject: undefined, text: undefined }])))}
                          className="rounded-full border border-lx-line bg-white px-2 py-0.5 text-[11.5px] font-medium text-lx-ink hover:border-[#e6d6b8]"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <ul className="space-y-2.5">
                    {roles.map((role) => {
                      const r = recipients[role] ?? { to: "", style: "concise" as SuggestionStyle };
                      return (
                        <StakeholderCard
                          key={role}
                          role={role}
                          recipient={r}
                          draft={messageFor(role, r)}
                          sources={pagesForRole(contentPages, role)}
                          figures={keyFigures(pagesForRole(contentPages, role)).length}
                          link={linkFor(role)}
                          onChange={(patch) => setRecipient(role, patch)}
                        />
                      );
                    })}
                  </ul>
                </Group>
              </TabPanel>

              {/* ------------------------------------------------ settings */}
              <TabPanel idBase="pubdrawer" value="settings" className={tab === "settings" ? "" : "hidden"}>
                <Group title="Publishing destination">
                  <Choice
                    name="Publishing destination"
                    value={dist.destination}
                    onChange={(v) => setDist({ destination: v, ...(v === "restricted" && dist.access === "anyone" ? { access: "invited" as const } : {}) }, v === "restricted" ? { anonymousAccess: false, requireEmail: true } : {})}
                    options={[
                      { value: "public", label: "Public link", hint: "One link for every reader", icon: <Globe2 aria-hidden /> },
                      { value: "restricted", label: "Restricted audience", hint: "Only the people you allow", icon: <Lock aria-hidden /> },
                      { value: "embed", label: "Embed on website", hint: "Get an iframe snippet", icon: <Code2 aria-hidden /> },
                    ]}
                  />
                </Group>

                <Group title="Audience access">
                  <Choice
                    name="Audience access"
                    value={dist.access}
                    onChange={(v) => setDist({ access: v }, v === "anyone" ? { anonymousAccess: true, requireEmail: false } : { anonymousAccess: false, requireEmail: true })}
                    options={[
                      { value: "anyone", label: "Anyone with the link", hint: "No sign-in needed", icon: <Globe2 aria-hidden /> },
                      { value: "emails", label: "Specific email addresses", hint: "Readers confirm their email", icon: <Mail aria-hidden /> },
                      { value: "invited", label: "Only invited stakeholders", hint: "The people you email", icon: <Users aria-hidden /> },
                    ]}
                  />
                  {dist.access === "emails" && (
                    <div>
                      <label htmlFor="pub-allowed" className="text-[12.5px] font-medium">
                        Allowed emails
                      </label>
                      <textarea
                        id="pub-allowed"
                        value={allowed}
                        onChange={(e) => setAllowed(e.target.value)}
                        onBlur={() => !badAllowed && setDist({ allowedEmails: allowedList })}
                        rows={2}
                        placeholder="cfo@meridianhospital.in, ops-lead@meridianhospital.in"
                        className={cn(input, "mt-1 h-auto py-2")}
                      />
                      {badAllowed && <p className="mt-1 text-[12px] text-[#9c2a12]">“{badAllowed}” is not a valid email address.</p>}
                    </div>
                  )}
                  {dist.access === "invited" && (
                    <p className="text-[12px] text-lx-muted">
                      {active.length ? `${active.length} stakeholder${active.length > 1 ? "s" : ""} from the Email tab will be invited.` : "Add stakeholder emails in the Email tab to invite them."}
                    </p>
                  )}
                </Group>

                <Group title="Security">
                  <Switch
                    id="pub-password"
                    checked={dist.passwordProtected}
                    onChange={(v) => setDist({ passwordProtected: v })}
                    label="Password protection"
                    description="Readers enter a password before the brochure opens."
                  />
                  {dist.passwordProtected && (
                    <input
                      aria-label="Brochure password"
                      type="text"
                      value={dist.password}
                      onChange={(e) => setDist({ password: e.target.value })}
                      placeholder="Choose a password"
                      className={input}
                    />
                  )}
                  <div>
                    <label htmlFor="pub-expiry2" className="text-[13.5px] font-medium">
                      Link expiration
                    </label>
                    <select
                      id="pub-expiry2"
                      value={expiryValue}
                      onChange={(e) => {
                        const v = e.target.value;
                        update(brochureId, { expiresAt: v === "never" ? null : v === "quote" ? DATES.linkExpires : new Date(Date.now() + 30 * 864e5).toISOString() });
                      }}
                      className={cn(input, "mt-1")}
                    >
                      <option value="never">No expiry</option>
                      <option value="30d">30 days from publishing</option>
                      {isNorthwind && <option value="quote">When the quote expires ({fmtDate(DATES.linkExpires)})</option>}
                    </select>
                  </div>
                  <Switch id="pub-nodl" checked={dist.disableDownload} onChange={(v) => setDist({ disableDownload: v })} label="Disable downloading" description="Hide the download option in the reader." />
                  <Switch id="pub-noprint" checked={dist.disablePrint} onChange={(v) => setDist({ disablePrint: v })} label="Disable printing" description="Ask the browser not to print the brochure." />
                </Group>

                <Group title="Reader experience">
                  <Switch id="pub-journeys" checked={dist.personalisedJourneys} onChange={(v) => setDist({ personalisedJourneys: v })} label="Enable personalised stakeholder journeys" description="Each reader starts on the pages for their role." />
                  <Switch id="pub-chat" checked={dist.contextualChat} onChange={(v) => setDist({ contextualChat: v })} label="Enable contextual AI chat" description="Readers ask about any block; answers cite the source." />
                  <Switch
                    id="pub-multi"
                    checked={multilingual}
                    onChange={(v) => update(brochureId, { languages: v ? DEFAULT_LANGUAGES.map((l) => l.code) : ["en"] })}
                    label="Enable multilingual experience"
                    description="English, Malayalam, Tamil and Hindi."
                  />
                  <Switch id="pub-voice2" checked={settings.allowVoice} onChange={(v) => update(brochureId, { allowVoice: v })} label="Enable voice interaction" description="Readers ask questions by voice." />
                </Group>

                <Group title="Version control">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-lx-line bg-lx-canvas/60 px-3 py-2.5">
                    <span className="text-[13.5px] font-medium">{target ? `Publish as v${target.version}` : `v${liveVersion} stays live`}</span>
                    <span className="text-[12px] text-lx-muted">
                      {target?.kind === "new" ? "Includes your Studio edits" : target ? `Releases saved v${target.version}` : "No new version to publish"}
                    </span>
                  </div>
                  <Switch
                    id="pub-latest"
                    checked={dist.includeLatestApproved}
                    onChange={(v) => setDist({ includeLatestApproved: v })}
                    label="Include latest approved changes"
                    description={changed ? "Your unpublished Studio edits become the new version." : "There are no unpublished edits right now."}
                  />
                  <Switch
                    id="pub-keep"
                    checked={dist.keepPreviousInternal}
                    onChange={(v) => setDist({ keepPreviousInternal: v })}
                    label="Keep previous version accessible internally"
                    description={liveVersion ? `v${liveVersion} stays in Versions for your team.` : "Earlier versions stay in Versions for your team."}
                  />
                </Group>
              </TabPanel>
            </div>

            {/* ------------------------------------------------ footer */}
            <footer className="space-y-3 border-t border-lx-line bg-white px-6 py-4">
              {target && (
                <label className="flex items-start gap-2 text-[12.5px] leading-5">
                  <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="mt-0.5 size-3.5 accent-[#C23A14]" />
                  I’ve reviewed v{target.version} and approve it for {dist.access === "anyone" ? "anyone with the link" : "the readers I’ve allowed"}.
                </label>
              )}
              {(badAddress || (active.length > 0 && mail && !mail.configured)) && (
                <p className="flex items-start gap-1.5 text-[12px] text-[#9c2a12]">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  {badAddress ? `“${badAddress}” is not a valid email address.` : "Email isn’t set up yet, so publishing will work but the stakeholder emails won’t be sent."}
                </p>
              )}
              <div className="flex items-center gap-2">
                <Btn variant="outline" size="lg" onClick={() => copy("drawer-link", shareUrl)} disabled={!origin}>
                  {copied === "drawer-link" ? <Check aria-hidden /> : <Copy aria-hidden />} {copied === "drawer-link" ? "Copied" : "Copy link"}
                </Btn>
                <button type="button" onClick={publish} disabled={blocking} className={cn(btn({ variant: "accent", size: "lg" }), "flex-1 [&_svg]:size-4")}>
                  {target ? <Sparkles aria-hidden /> : <Send aria-hidden />} {primaryLabel}
                </button>
              </div>
              {versionAfter > 0 && <p className="text-center text-[11.5px] text-lx-muted">{settings.sharePath} will serve v{versionAfter}</p>}
            </footer>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MailSetupNote({ mail }: { mail: MailStatus | null }) {
  if (!mail) return null;
  if (mail.configured)
    return (
      <p className="mx-6 mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12.5px] text-emerald-900">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden /> Emails are sent with Twilio SendGrid from {mail.from}.
      </p>
    );
  return (
    <div className="mx-6 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-5 text-amber-900">
      <p className="flex items-center gap-1.5 font-medium">
        <AlertTriangle className="size-3.5" aria-hidden /> Twilio SendGrid isn’t connected
      </p>
      <p className="mt-1">
        You can write the emails now. To send them, add these to <code className="font-mono">apps/web/.env.local</code> and restart the dev server:
      </p>
      <pre className="mt-1.5 overflow-x-auto rounded bg-white/70 px-2 py-1.5 font-mono text-[11.5px]">{`SENDGRID_API_KEY=SG.your-key
MAIL_FROM=you@your-verified-domain.com
MAIL_FROM_NAME=Your name`}</pre>
    </div>
  );
}

function StakeholderCard({
  role,
  recipient,
  draft,
  sources,
  figures,
  link,
  onChange,
}: {
  role: string;
  recipient: Recipient;
  draft: EmailDraft;
  sources: Page[];
  figures: number;
  link: string;
  onChange: (patch: Partial<Recipient>) => void;
}) {
  const emails = parseEmails(recipient.to);
  const hasTo = emails.length > 0;
  const [open, setOpen] = React.useState(false);
  const expanded = hasTo || open;
  const edited = recipient.subject !== undefined || recipient.text !== undefined;
  const id = role.toLowerCase().replace(/\W+/g, "-");

  return (
    <li className={cn("rounded-lg border bg-white", hasTo ? "border-[#e6d6b8]" : "border-lx-line")}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
        <span className="inline-flex min-w-[96px] items-center gap-1.5 text-[13px] font-semibold">
          <span className={cn("size-1.5 rounded-full", hasTo ? "bg-lx-accent" : "bg-lx-line")} aria-hidden />
          {role}
        </span>
        <label htmlFor={`to-${id}`} className="sr-only">
          {role} email addresses
        </label>
        <input
          id={`to-${id}`}
          value={recipient.to}
          onChange={(e) => onChange({ to: e.target.value })}
          placeholder={`${role.toLowerCase().replace(/\s+/g, ".")}@company.com`}
          className={cn(input, "h-8 min-w-[200px] flex-1")}
        />
        {!hasTo && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-[12px] font-medium text-lx-accent-ink hover:underline">
            {open ? "Hide draft" : "See draft"}
          </button>
        )}
      </div>
      {expanded && (
        <div className="space-y-2.5 border-t border-lx-line px-3 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-lx-accent-ink">
              <Sparkles className="size-3" aria-hidden /> Suggested from {sources.length} page{sources.length === 1 ? "" : "s"}
              {figures ? ` · ${figures} figure${figures === 1 ? "" : "s"}` : ""}
            </span>
            <span className="ml-auto flex gap-1" role="radiogroup" aria-label={`Suggestion style for ${role}`}>
              {SUGGESTION_STYLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={recipient.style === s.value && !edited}
                  title={s.hint}
                  onClick={() => onChange({ style: s.value, subject: undefined, text: undefined })}
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[11.5px] font-medium",
                    recipient.style === s.value && !edited ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line text-lx-ink hover:border-[#e6d6b8]",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </span>
          </div>
          <p className="truncate text-[11.5px] text-lx-muted" title={sources.map((p) => p.title).join(", ")}>
            Based on: {sources.map((p) => p.title).join(" · ")}
          </p>
          <div>
            <label htmlFor={`subj-${id}`} className="text-[12px] font-medium">
              Subject
            </label>
            <input id={`subj-${id}`} value={draft.subject} onChange={(e) => onChange({ subject: e.target.value })} className={cn(input, "mt-1")} />
          </div>
          <div>
            <label htmlFor={`body-${id}`} className="text-[12px] font-medium">
              Message
            </label>
            <textarea
              id={`body-${id}`}
              value={draft.text}
              onChange={(e) => onChange({ text: e.target.value })}
              rows={11}
              className={cn(input, "mt-1 h-auto py-2 font-[inherit] leading-5")}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11.5px] text-lx-muted">
            <span className="truncate">Link: {link}</span>
            {edited && (
              <button type="button" onClick={() => onChange({ subject: undefined, text: undefined })} className="inline-flex shrink-0 items-center gap-1 font-medium text-lx-ink hover:underline">
                <RotateCcw className="size-3" aria-hidden /> Use suggestion
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function DoneView({
  phase,
  shareUrl,
  sharePath,
  brochureId,
  brochureTitle,
  embed,
  copied,
  copy,
  onRetry,
  onClose,
}: {
  phase: Extract<Phase, { kind: "done" }>;
  shareUrl: string;
  sharePath: string;
  brochureId: string;
  brochureTitle: string;
  embed: string | null;
  copied: string | null;
  copy: (key: string, text: string) => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const sent = phase.results?.filter((r) => r.ok).length ?? 0;
  const failed = phase.results?.filter((r) => !r.ok) ?? [];
  const nothingDone = !phase.published && sent === 0;
  const shareText = `${brochureTitle}: ${shareUrl}`;
  const shareLinks = [
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(shareText)}`, icon: <MessageCircle aria-hidden /> },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`, icon: <Share2 aria-hidden /> },
    { label: "Email app", href: `mailto:?subject=${encodeURIComponent(brochureTitle)}&body=${encodeURIComponent(shareText)}`, icon: <Mail aria-hidden /> },
  ];

  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6" role="status">
        <div className="flex items-center gap-3">
          {nothingDone ? (
            <span className="grid size-11 place-items-center rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200">
              <AlertTriangle className="size-5" aria-hidden />
            </span>
          ) : (
            <span className="grid size-11 place-items-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
              <Check className="size-5" aria-hidden />
            </span>
          )}
          <div>
            <p className="text-[15px] font-semibold">{phase.published ? `v${phase.version} is live` : `v${phase.version} is still live`}</p>
            <p className="text-[12.5px] text-lx-muted">
              {phase.results ? `${sent} of ${phase.results.length} stakeholder email${phase.results.length === 1 ? "" : "s"} sent` : phase.sendError ? "Stakeholder emails were not sent" : "No stakeholder emails this time"}
            </p>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Live URL</p>
          <div className="flex items-center gap-2 rounded-lg border border-lx-line bg-lx-canvas/60 px-3 py-2">
            <Globe2 className="size-4 shrink-0 text-lx-muted" aria-hidden />
            <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{shareUrl}</code>
          </div>
          <div className="mt-2 flex gap-2">
            <Btn variant="primary" size="lg" className="flex-1" onClick={() => copy("done-link", shareUrl)}>
              {copied === "done-link" ? <Check aria-hidden /> : <Copy aria-hidden />} {copied === "done-link" ? "Copied" : "Copy link"}
            </Btn>
            <a href={sharePath} target="_blank" rel="noopener" className={cn(btn({ variant: "outline", size: "lg" }), "flex-1")}>
              <Eye aria-hidden /> Preview <ArrowUpRight aria-hidden />
            </a>
          </div>
        </div>

        {(phase.results || phase.sendError) && (
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Stakeholder emails</p>
            {phase.sendError ? (
              <p className="flex items-start gap-2 rounded-lg border border-[#f3d2c5] bg-[#fff6f2] px-3 py-2 text-[12.5px] text-[#9c2a12]">
                <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {phase.sendError}
              </p>
            ) : (
              <ul className="divide-y divide-lx-line overflow-hidden rounded-lg border border-lx-line">
                {phase.results!.map((r) => (
                  <li key={r.id} className="flex items-start gap-2 px-3 py-2 text-[12.5px]">
                    {r.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0 text-[#9c2a12]" aria-hidden />}
                    <span className="font-medium">{r.id}</span>
                    <span className={cn("min-w-0 flex-1", r.ok ? "text-lx-muted" : "text-[#9c2a12]")}>{r.ok ? "Sent" : r.error}</span>
                  </li>
                ))}
              </ul>
            )}
            {(phase.sendError || failed.length > 0) && (
              <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-lx-accent-ink hover:underline">
                <RotateCcw className="size-3.5" aria-hidden /> Edit and send again
              </button>
            )}
          </div>
        )}

        <div>
          <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Share</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {shareLinks.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={cn(btn({ variant: "outline", size: "md" }), "justify-center")}>
                {s.icon} {s.label}
              </a>
            ))}
            <Link href={`/app/brochures/${brochureId}/publish`} className={cn(btn({ variant: "outline", size: "md" }), "justify-center")}>
              <QrCode aria-hidden /> QR code
            </Link>
          </div>
        </div>

        {embed && (
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-lx-muted">Embed on your website</p>
            <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-lx-line bg-lx-canvas/60 px-3 py-2 font-mono text-[11.5px]">{embed}</pre>
            <Btn variant="ghost" size="sm" className="mt-1" onClick={() => copy("embed", embed)}>
              {copied === "embed" ? <Check aria-hidden /> : <Code2 aria-hidden />} {copied === "embed" ? "Copied" : "Copy embed code"}
            </Btn>
          </div>
        )}
      </div>
      <footer className="flex justify-end border-t border-lx-line px-6 py-4">
        <Btn variant="outline" size="lg" onClick={onClose}>
          Done
        </Btn>
      </footer>
    </>
  );
}
