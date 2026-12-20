"use client";

import { Copy, ExternalLink, Loader2, Lock, Play, Rocket, Save, Sparkles, Wand2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { BrochureRenderer } from "@/components/brochure/BrochureRenderer";
import { Presenter } from "@/components/brochure/present/Presenter";
import { SlideshowPreview } from "@/components/brochure/present/SlideshowPreview";
import { stageMotion } from "@/components/motion/presets";
import { EmptyState, PageHeader, Pill, Section, SimButton, StatTile } from "@/components/sim/ui";
import { type RewriteChecks, streamRewrite } from "@/lib/api";
import { errorText, live, type LiveBrochure, type PageCheck, type Published } from "@/lib/live/api";
import type { Block, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BLOCK_LABEL, editableText, withText } from "./block-edit";
import { usePoll } from "./usePoll";
import { LiveSwarm } from "./LiveSwarm";

const GENERATING = new Set(["pending", "running"]);

function checkText(c: PageCheck): string {
  return String(c.message ?? c.detail ?? c.kind ?? JSON.stringify(c));
}

/** One block: edit its text, or ask the model to rewrite it (numbers/dates/commitments checked). */
function BlockEditor({
  block,
  role,
  onChange,
}: {
  block: Block;
  role: string | null;
  onChange: (b: Block) => void;
}) {
  const text = editableText(block);
  const [instruction, setInstruction] = React.useState("");
  const [proposal, setProposal] = React.useState<{ text: string; checks?: RewriteChecks; streaming: boolean } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => abortRef.current?.abort(), []);

  if (text === null) {
    return (
      <div className="rounded-lg border border-lx-line bg-lx-canvas px-3 py-2 text-xs text-lx-muted">
        {BLOCK_LABEL[block.type]} block: edit its source in the document and regenerate.
      </div>
    );
  }

  const rewrite = async () => {
    if (!instruction.trim()) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setError(null);
    setProposal({ text: "", streaming: true });
    try {
      let acc = "";
      for await (const ev of streamRewrite({ text, instruction: instruction.trim(), ...(role ? { role } : {}) }, ac.signal)) {
        if (ev.event === "token") {
          acc += ev.data.text;
          setProposal({ text: acc, streaming: true });
        } else if (ev.event === "done") setProposal({ text: ev.data.text, checks: ev.data.checks, streaming: false });
        else if (ev.event === "error") throw new Error(ev.data.message);
      }
    } catch (e) {
      if (!ac.signal.aborted) {
        setError(errorText(e));
        setProposal(null);
      }
    }
  };

  const checksOk =
    proposal?.checks &&
    proposal.checks.numbers_preserved &&
    proposal.checks.dates_preserved &&
    proposal.checks.currency_preserved &&
    proposal.checks.commitments_preserved !== false;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">
        {BLOCK_LABEL[block.type]}
        {block.locked && (
          <span className="inline-flex items-center gap-1 normal-case tracking-normal text-lx-accent-ink">
            <Lock className="size-3" /> Locked (pricing / dates / legal)
          </span>
        )}
        {block.source_chunk_ids.length > 0 && <span className="normal-case tracking-normal">· {block.source_chunk_ids.length} sources</span>}
      </div>
      <textarea
        value={text}
        disabled={block.locked}
        onChange={(e) => onChange(withText(block, e.target.value))}
        rows={Math.min(10, Math.max(block.type === "heading" || block.type === "metric" ? 1 : 3, text.split("\n").length + 1))}
        className="w-full resize-y rounded-lg border border-lx-line bg-white px-3 py-2 text-sm leading-relaxed text-lx-ink disabled:bg-lx-canvas disabled:text-lx-muted"
      />
      {!block.locked && (
        <div className="flex gap-2">
          <input
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void rewrite()}
            placeholder="Ask AI: make it shorter, simpler, more technical…"
            className="h-8 flex-1 rounded-lg border border-lx-line bg-white px-3 text-[13px] text-lx-ink"
          />
          <SimButton size="sm" onClick={() => void rewrite()} disabled={!instruction.trim() || proposal?.streaming}>
            {proposal?.streaming ? <Loader2 className="animate-spin" /> : <Wand2 />} Rewrite
          </SimButton>
        </div>
      )}
      {error && <p className="text-xs text-[#A3241B]">{error}</p>}
      {proposal && (
        <div className="rounded-lg border border-lx-accent/40 bg-lx-peach/30 p-3">
          <p className="whitespace-pre-wrap text-sm text-lx-ink">{proposal.text || "…"}</p>
          {proposal.checks && (
            <div className="mt-2 text-xs">
              {checksOk ? (
                <span className="text-emerald-800">Numbers, dates, currency and commitments preserved.</span>
              ) : (
                <span className="text-[#A3241B]">
                  Check before applying.
                  {proposal.checks.missing.length > 0 && ` Missing: ${proposal.checks.missing.join(", ")}.`}
                  {proposal.checks.added.length > 0 && ` Added: ${proposal.checks.added.join(", ")}.`}
                </span>
              )}
            </div>
          )}
          {!proposal.streaming && (
            <div className="mt-2 flex gap-2">
              <SimButton
                size="sm"
                variant="primary"
                onClick={() => {
                  onChange(withText(block, proposal.text));
                  setProposal(null);
                  setInstruction("");
                }}
              >
                Apply
              </SimButton>
              <SimButton size="sm" variant="ghost" onClick={() => setProposal(null)}>
                Discard
              </SimButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ShareBox({ pub }: { pub: Published }) {
  const [copied, setCopied] = React.useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/b/${pub.share_token}` : pub.share_url;
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <div className="text-sm font-medium text-emerald-900">Published v{pub.version}. Share this link:</div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md bg-white px-2 py-1.5 text-xs text-lx-ink ring-1 ring-emerald-200">{url}</code>
        <SimButton
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          <Copy /> {copied ? "Copied" : "Copy"}
        </SimButton>
        <SimButton size="sm" variant="primary" asChild>
          <a href={`/b/${pub.share_token}`} target="_blank" rel="noreferrer">
            <ExternalLink /> Open reader
          </a>
        </SimButton>
      </div>
      <p className="mt-2 text-xs text-emerald-900/80">
        Readers pick their role and language, ask grounded questions about any block, and can talk to the voice agent.
      </p>
    </div>
  );
}

export function LiveStudio({ brochureId }: { brochureId: string }) {
  const brochure = usePoll(() => live.brochure(brochureId), [brochureId], {
    keepPolling: (b) => GENERATING.has(b.generation_status ?? "ready"),
  });
  const versions = usePoll(() => live.versions(brochureId), [brochureId]);
  const [role, setRole] = React.useState<string | null>(null);
  const [docId, setDocId] = React.useState<string | null>(null);
  const [sourceName, setSourceName] = React.useState<string | null>(null);
  /** Full-screen slideshow: opened by Present, or on its own when generation finishes on this screen. */
  const [presenting, setPresenting] = React.useState<{ autoplay: boolean; slide: number } | null>(null);
  const [drafts, setDrafts] = React.useState<Record<string, Page>>({});
  const [pageId, setPageId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [checks, setChecks] = React.useState<Record<string, PageCheck[]>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [published, setPublished] = React.useState<Published | null>(null);

  // Role + parent document come from the brochure list (the Brochure contract has neither).
  React.useEffect(() => {
    live
      .documents()
      .then(async (docs) => {
        for (const d of docs) {
          const f = await live.folder(d.id).catch(() => null);
          const hit = f?.brochures.find((x) => x.id === brochureId);
          if (hit) {
            setRole(hit.role);
            setDocId(d.id);
            setSourceName(d.filename);
            return;
          }
        }
      })
      .catch(() => undefined);
  }, [brochureId]);

  const b: LiveBrochure | null = brochure.data;

  // Generation finished while watching: play the new brochure as a slideshow straight away.
  const status = b?.generation_status ?? null;
  const [prevStatus, setPrevStatus] = React.useState(status);
  if (status !== prevStatus) {
    setPrevStatus(status);
    if (prevStatus && GENERATING.has(prevStatus) && (status === "ready" || status === undefined)) setPresenting({ autoplay: true, slide: 0 });
  }
  const pages = React.useMemo(() => (b ? [...b.pages].sort((x, y) => x.order - y.order).map((p) => drafts[p.id] ?? p) : []), [b, drafts]);
  const current = pages.find((p) => p.id === pageId) ?? pages[0] ?? null;
  const dirty = Object.keys(drafts);
  const latestPublished = (versions.data ?? []).filter((v) => v.status === "published").sort((x, y) => y.version - x.version)[0];
  const shareInfo: Published | null =
    published ?? (latestPublished?.share_token ? { share_token: latestPublished.share_token, version: latestPublished.version, share_url: "" } : null);
  const analytics = usePoll(() => live.analytics(brochureId), [brochureId, shareInfo?.version]);

  const updateBlock = (page: Page, block: Block) =>
    setDrafts((d) => ({ ...d, [page.id]: { ...page, blocks: page.blocks.map((x) => (x.id === block.id ? block : x)) } }));

  const saveAll = async () => {
    setSaving(true);
    setError(null);
    try {
      const next: Record<string, PageCheck[]> = {};
      for (const id of dirty) {
        const p = drafts[id]!;
        const res = await live.patchPage(brochureId, id, { title: p.title, blocks: p.blocks });
        next[id] = res.checks ?? [];
      }
      setChecks((c) => ({ ...c, ...next }));
      setDrafts({});
      brochure.reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setPublishing(true);
    setError(null);
    try {
      if (dirty.length) await saveAll();
      const res = await live.publish(brochureId);
      setPublished(res);
      versions.reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPublishing(false);
    }
  };

  if (brochure.error && !b) return <EmptyState title="Couldn't load this brochure" description={brochure.error} />;
  if (!b) return <p className="text-sm text-lx-muted">Loading…</p>;

  if (GENERATING.has(b.generation_status ?? "ready")) return <LiveSwarm title={b.title || "this brochure"} />;
  if (b.generation_status === "failed") {
    return (
      <EmptyState
        title="Generation failed"
        description="Go back to the document and generate again."
        action={docId ? <SimButton asChild><Link href={`/app/live/${docId}`}>Back to document</Link></SimButton> : undefined}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={docId ? <Link href={`/app/live/${docId}`}>Back to document</Link> : <Link href="/app/live">Live workspace</Link>}
        title={b.title}
        meta={
          <>
            <Pill>{b.status === "published" ? "Published" : "Draft"}</Pill>
            {role && <Pill tone="accent">{role}</Pill>}
            <span>{pages.length} pages</span>
            {versions.data && <span>· {versions.data.length} versions</span>}
          </>
        }
        actions={
          <>
            <SimButton variant="primary" onClick={() => setPresenting({ autoplay: false, slide: 0 })} disabled={!pages.length}>
              <Play /> Present
            </SimButton>
            <SimButton onClick={() => void saveAll()} disabled={!dirty.length || saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} Save{dirty.length ? ` (${dirty.length})` : ""}
            </SimButton>
            <SimButton variant="accent" onClick={() => void publish()} disabled={publishing || !pages.length}>
              {publishing ? <Loader2 className="animate-spin" /> : <Rocket />} Publish
            </SimButton>
          </>
        }
      />
      {error && <p className="text-sm text-[#A3241B]">{error}</p>}
      {shareInfo && <ShareBox pub={shareInfo} />}

      {pages.length > 0 && !presenting && (
        <section aria-label="Slideshow">
          <SlideshowPreview
            key={b.id}
            title={b.title}
            audience={role ?? undefined}
            sourceLabel={sourceName ?? "the source document"}
            pages={pages}
            backdrop={stageMotion({ brochureId: b.id, role })}
            autoplay
            onExpand={(slide) => setPresenting({ autoplay: false, slide })}
          />
        </section>
      )}
      {presenting && pages.length > 0 && (
        <Presenter
          title={b.title}
          audience={role ?? undefined}
          sourceLabel={sourceName ?? "the source document"}
          pages={pages}
          backdrop={stageMotion({ brochureId: b.id, role })}
          autoplay={presenting.autoplay}
          initialIndex={presenting.slide}
          closeLabel="Back to the editor"
          onClose={() => setPresenting(null)}
        />
      )}

      {pages.length === 0 ? (
        <EmptyState title="This brochure has no pages" description="Generate it again from the document." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[180px_minmax(0,1fr)_minmax(0,420px)]">
          <nav className="space-y-1">
            {pages.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPageId(p.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                  current?.id === p.id ? "bg-lx-ink text-white" : "text-lx-ink hover:bg-lx-canvas",
                )}
              >
                <span className="text-xs opacity-60">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                {drafts[p.id] && <span className="size-1.5 rounded-full bg-lx-accent" aria-label="Unsaved" />}
              </button>
            ))}
          </nav>

          {current && (
            <>
              <div className="min-w-0 overflow-hidden rounded-xl border border-lx-line bg-white p-6">
                <BrochureRenderer brochure={b} page={current} mode="read" />
              </div>
              <Section title="Edit page" description="Edit text directly or ask AI. Locked blocks keep pricing, dates and legal terms exact.">
                <div className="space-y-5">
                  <label className="block text-xs text-lx-muted">
                    Page title
                    <input
                      value={current.title}
                      onChange={(e) => setDrafts((d) => ({ ...d, [current.id]: { ...current, title: e.target.value } }))}
                      className="mt-1 h-9 w-full rounded-lg border border-lx-line bg-white px-3 text-sm text-lx-ink"
                    />
                  </label>
                  {(checks[current.id] ?? []).length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <div className="mb-1 font-medium">Validator warnings after saving</div>
                      <ul className="list-disc space-y-0.5 pl-4">
                        {checks[current.id]!.map((c, i) => (
                          <li key={i}>{checkText(c)}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {current.blocks.map((block) => (
                    <BlockEditor key={block.id} block={block} role={role} onChange={(nb) => updateBlock(current, nb)} />
                  ))}
                </div>
              </Section>
            </>
          )}
        </div>
      )}

      {shareInfo && analytics.data && (
        <Section title="Reader analytics" description="Live from reader sessions on the published link." actions={<SimButton size="sm" onClick={analytics.reload}><Sparkles /> Refresh</SimButton>}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Sessions" value={analytics.data.sessions} />
            <StatTile label="Page views" value={analytics.data.views} />
            <StatTile label="Questions" value={analytics.data.questions} />
            <StatTile label="Unresolved" value={analytics.data.unresolved} />
          </div>
        </Section>
      )}
    </div>
  );
}
