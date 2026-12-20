"use client";

import { Check, ExternalLink, Loader2, Play, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { SwarmOverlay } from "@/components/features/generate/SwarmOverlay";
import { SWARM_MS } from "@/components/features/generate/SwarmStage";
import { EmptyState, PageHeader, Pill, Section, SeverityPill, SimButton, StatusPill, TabPanel, Tabs } from "@/components/sim/ui";
import {
  type BrochureSummary,
  type Chunk,
  errorText,
  type Intelligence,
  live,
} from "@/lib/live/api";
import { cn } from "@/lib/utils";
import { DocStatus } from "./LiveHome";
import { usePoll } from "./usePoll";

const ANALYSING = new Set(["not_started", "pending", "running"]);
const GENERATING = new Set(["pending", "running"]);

const CATEGORY: Record<string, string> = {
  dense: "Dense passage",
  undefined_term: "Undefined term",
  ambiguous: "Ambiguous",
  missing_evidence: "Missing evidence",
  complex_table: "Complex table",
  conflict: "Conflict",
};

/** A chunk id that loads its source text on demand. */
function Evidence({ ids }: { ids: string[] }) {
  const [open, setOpen] = React.useState<string | null>(null);
  const [chunks, setChunks] = React.useState<Record<string, Chunk | string>>({});
  if (!ids.length) return null;
  const toggle = async (id: string) => {
    setOpen((o) => (o === id ? null : id));
    if (chunks[id]) return;
    try {
      const c = await live.chunk(id);
      setChunks((m) => ({ ...m, [id]: c }));
    } catch (e) {
      setChunks((m) => ({ ...m, [id]: errorText(e) }));
    }
  };
  const shown = open ? chunks[open] : undefined;
  return (
    <div className="mt-1.5">
      <div className="flex flex-wrap gap-1">
        {ids.slice(0, 6).map((id, i) => {
          const c = chunks[id];
          const label = c && typeof c !== "string" && c.page_number ? `p. ${c.page_number}` : `Source ${i + 1}`;
          return (
            <button
              key={id}
              type="button"
              onClick={() => void toggle(id)}
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] ring-1 ring-inset",
                open === id ? "bg-lx-ink text-white ring-lx-ink" : "bg-lx-canvas text-lx-muted ring-lx-line hover:text-lx-ink",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {open && (
        <blockquote className="mt-2 max-h-48 overflow-auto rounded-md border-l-2 border-lx-accent bg-lx-canvas px-3 py-2 text-xs leading-relaxed text-lx-ink">
          {!shown ? "Loading…" : typeof shown === "string" ? shown : `${shown.section ? `${shown.section} · ` : ""}${shown.text}`}
        </blockquote>
      )}
    </div>
  );
}

function Step({ done, active, label, hint }: { done: boolean; active: boolean; label: string; hint?: string }) {
  return (
    <li className="flex min-w-0 flex-1 items-center gap-2">
      <span
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
          done ? "bg-emerald-600 text-white" : active ? "bg-lx-accent text-white" : "bg-lx-canvas text-lx-muted ring-1 ring-lx-line",
        )}
      >
        {done ? <Check className="size-3.5" /> : active ? <Loader2 className="size-3.5 animate-spin" /> : null}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium text-lx-ink">{label}</span>
        {hint && <span className="block truncate text-[11px] text-lx-muted">{hint}</span>}
      </span>
    </li>
  );
}

function GeneratePanel({
  docId,
  ready,
  onStart,
  onSettled,
  onGenerated,
}: {
  docId: string;
  ready: boolean;
  onStart: (roles: string[], keywords: string[]) => void;
  onSettled: (ok: boolean) => void;
  onGenerated: () => void;
}) {
  const personas = usePoll(() => live.personas(), []);
  const [roles, setRoles] = React.useState<string[]>([]);
  const [keywords, setKeywords] = React.useState("");
  const [pages, setPages] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toggle = (id: string) => setRoles((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id].slice(0, 5)));

  const submit = async () => {
    setBusy(true);
    setError(null);
    const kw = keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    onStart(roles, kw);
    try {
      await live.generate(docId, {
        roles,
        keywords: kw,
        ...(pages ? { max_pages: Number(pages) } : {}),
        ...(title.trim() ? { title: title.trim() } : {}),
      });
      onGenerated();
      onSettled(true);
    } catch (e) {
      setError(errorText(e));
      onSettled(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      title="Generate brochures"
      description="One brochure per stakeholder, grounded in this document. Leave every role unticked for one general brochure."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(personas.data ?? []).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p.id)}
              title={p.needs.join(" · ")}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs ring-1 ring-inset transition-colors",
                roles.includes(p.id) ? "bg-lx-ink text-white ring-lx-ink" : "bg-white text-lx-ink ring-lx-line hover:bg-lx-canvas",
              )}
            >
              {p.name}
            </button>
          ))}
          {personas.error && <span className="text-xs text-[#A3241B]">{personas.error}</span>}
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_120px]">
          <label className="text-xs text-lx-muted">
            Title (optional)
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Defaults to the file name"
              className="mt-1 h-9 w-full rounded-lg border border-lx-line bg-white px-3 text-sm text-lx-ink"
            />
          </label>
          <label className="text-xs text-lx-muted">
            Focus keywords (comma separated)
            <input
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="pricing, security, rollout"
              className="mt-1 h-9 w-full rounded-lg border border-lx-line bg-white px-3 text-sm text-lx-ink"
            />
          </label>
          <label className="text-xs text-lx-muted">
            Pages
            <select
              value={pages}
              onChange={(e) => setPages(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-lx-line bg-white px-2 text-sm text-lx-ink"
            >
              <option value="">Default</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-3">
          <SimButton variant="accent" onClick={() => void submit()} disabled={!ready || busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {roles.length > 1 ? `Generate ${roles.length} brochures` : "Generate brochure"}
          </SimButton>
          {!ready && <span className="text-xs text-lx-muted">Available once extraction finishes.</span>}
          {error && <span className="text-xs text-[#A3241B]">{error}</span>}
        </div>
      </div>
    </Section>
  );
}

function BrochureRow({ b }: { b: BrochureSummary }) {
  const published = b.versions.filter((v) => v.status === "published").sort((x, y) => y.version - x.version)[0];
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-lx-ink">{b.title}</div>
        <div className="text-xs text-lx-muted">
          {b.role ? `Stakeholder: ${b.role}` : "General"}
          {b.keywords.length ? ` · ${b.keywords.join(", ")}` : ""}
          {b.versions.length ? ` · ${b.versions.length} version${b.versions.length > 1 ? "s" : ""}` : ""}
        </div>
        {b.generation_error && <div className="mt-1 text-xs text-[#A3241B]">{b.generation_error}</div>}
      </div>
      {GENERATING.has(b.generation_status) ? (
        <Pill tone="accent">
          <Loader2 className="size-3 animate-spin" /> Generating
        </Pill>
      ) : b.generation_status === "failed" ? (
        <Pill className="bg-lx-rose text-[#A3241B]">Failed</Pill>
      ) : published ? (
        <Pill tone="success">Published v{published.version}</Pill>
      ) : (
        <Pill>Draft</Pill>
      )}
      {published?.share_token && (
        <SimButton size="sm" asChild>
          <a href={`/b/${published.share_token}`} target="_blank" rel="noreferrer">
            <ExternalLink /> Reader
          </a>
        </SimButton>
      )}
      {b.generation_status === "ready" ? (
        <SimButton size="sm" variant="primary" asChild>
          <Link href={`/app/live/brochures/${b.id}`}>Open studio</Link>
        </SimButton>
      ) : (
        <SimButton size="sm" variant="primary" disabled>
          Open studio
        </SimButton>
      )}
    </li>
  );
}

function Overview({ intel }: { intel: Intelligence }) {
  return (
    <div className="space-y-6">
      <Section title="Summary" badge={intel.doc_type ? <Pill>{intel.doc_type}</Pill> : undefined}>
        {intel.summary ? (
          <>
            <p className="text-sm leading-relaxed text-lx-ink">{intel.summary}</p>
            <Evidence ids={intel.summary_chunk_ids} />
          </>
        ) : (
          <p className="text-sm text-lx-muted">No summary yet.</p>
        )}
      </Section>
      <Section title="Key facts" description="Extracted with citations; numbers are checked against the source.">
        {intel.key_facts.length === 0 ? (
          <p className="text-sm text-lx-muted">No key facts yet.</p>
        ) : (
          <ul className="space-y-3">
            {intel.key_facts.map((f, i) => (
              <li key={i} className="text-sm text-lx-ink">
                <Pill className="mr-2">{f.kind}</Pill>
                {f.text}
                <Evidence ids={f.source_chunk_ids} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Outline">
        <ul className="space-y-1 text-sm">
          {intel.sections.map((s) => (
            <li key={s.id} className="flex gap-2 text-lx-ink" style={{ paddingLeft: (s.level - 1) * 16 }}>
              <span className="flex-1 truncate">{s.title}</span>
              <span className="shrink-0 text-xs text-lx-muted">
                {s.page_start ? `p. ${s.page_start}${s.page_end && s.page_end !== s.page_start ? `–${s.page_end}` : ""}` : ""} · {s.chunk_count} chunks
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Stakeholders({ intel }: { intel: Intelligence }) {
  if (!intel.stakeholders.length) return <EmptyState title="No stakeholder analysis yet" />;
  return (
    <div className="space-y-6">
      {intel.stakeholders.map((r) => (
        <Section
          key={r.role}
          title={r.name}
          badge={<Pill tone={r.score >= 0.7 ? "success" : r.score >= 0.4 ? "neutral" : "accent"}>{Math.round(r.score * 100)}% covered</Pill>}
          description={`${r.addressed} addressed · ${r.partial} partial · ${r.gap} gaps`}
        >
          <ul className="space-y-3">
            {r.requirements.map((q) => (
              <li key={q.id} className="text-sm text-lx-ink">
                <div className="flex items-start gap-2">
                  <StatusPill status={q.status} />
                  <span className="flex-1">{q.requirement}</span>
                </div>
                {q.note && <p className="mt-1 pl-1 text-xs text-lx-muted">{q.note}</p>}
                <Evidence ids={q.evidence_chunk_ids} />
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </div>
  );
}

function Friction({ docId, version }: { docId: string; version: string }) {
  const report = usePoll(() => live.friction(docId), [docId, version]);
  if (report.error) return <p className="text-sm text-[#A3241B]">{report.error}</p>;
  if (!report.data) return <p className="text-sm text-lx-muted">Loading…</p>;
  const r = report.data;
  if (!r.total) return <EmptyState title="No friction found" description="Furrow found nothing that should slow a reader down." />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(r.by_category).map(([k, n]) => (
          <Pill key={k}>
            {CATEGORY[k] ?? k} · {n}
          </Pill>
        ))}
      </div>
      <ul className="space-y-3">
        {[...r.findings]
          .sort((a, b) => b.severity - a.severity)
          .map((f) => (
            <li key={f.id} className="rounded-xl border border-lx-line bg-white p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-lx-muted">
                <SeverityPill severity={Math.min(3, Math.max(1, f.severity)) as 1 | 2 | 3} />
                <span className="font-medium text-lx-ink">{CATEGORY[f.category] ?? f.category}</span>
                {f.page_number && <span>p. {f.page_number}</span>}
                {f.section_title && <span>· {f.section_title}</span>}
                {f.affected_roles.length > 0 && <span>· affects {f.affected_roles.join(", ")}</span>}
              </div>
              {f.excerpt && <blockquote className="mt-2 border-l-2 border-lx-accent pl-3 text-sm italic text-lx-ink">“{f.excerpt}”</blockquote>}
              <p className="mt-2 text-sm text-lx-ink">{f.explanation}</p>
              {f.treatment && <p className="mt-1 text-sm text-emerald-800">Fix: {f.treatment}</p>}
            </li>
          ))}
      </ul>
    </div>
  );
}

export function LiveDocument({ docId }: { docId: string }) {
  const doc = usePoll(() => live.document(docId), [docId], {
    keepPolling: (d) => d.status === "uploaded" || d.status === "processing",
  });
  const ready = doc.data?.status === "ready";
  const intel = usePoll(() => live.intelligence(docId), [docId, doc.data?.status], {
    intervalMs: 4000,
    keepPolling: (i) => doc.data?.status !== "failed" && (ANALYSING.has(i.status) || !ready),
  });
  const folder = usePoll(() => live.folder(docId), [docId], {
    keepPolling: (f) => f.brochures.some((b) => GENERATING.has(b.generation_status)),
  });
  const [tab, setTab] = React.useState("overview");
  const [actionError, setActionError] = React.useState<string | null>(null);

  const brochures = folder.data?.brochures ?? [];
  // The agent-swarm moment: shown from the click until the job is done, and never for less than one loop of the scene.
  const generatingNow = brochures.some((b) => GENERATING.has(b.generation_status));
  const [swarm, setSwarm] = React.useState<{ roles: string[]; keywords: string[] } | null>(null);
  const [inflight, setInflight] = React.useState(false);
  const [minElapsed, setMinElapsed] = React.useState(true);
  const showSwarm = !!swarm && (inflight || generatingNow || !minElapsed);
  const analysed = intel.data?.status === "ready";
  const generated = brochures.some((b) => b.generation_status === "ready");
  const published = brochures.some((b) => b.versions.some((v) => v.status === "published"));

  const rerun = async (kind: "analyse" | "ingest") => {
    setActionError(null);
    try {
      if (kind === "analyse") await live.analyse(docId);
      else await live.reingest(docId);
      doc.reload();
      intel.reload();
    } catch (e) {
      setActionError(errorText(e));
    }
  };

  if (doc.error && !doc.data) return <EmptyState title="Couldn't load this document" description={doc.error} />;
  if (!doc.data) return <p className="text-sm text-lx-muted">Loading…</p>;
  const d = doc.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link href="/app/live">Live workspace</Link>}
        title={d.filename}
        meta={
          <>
            <DocStatus status={d.status} />
            {d.page_count ? <span>{d.page_count} pages</span> : null}
            {d.error && <span className="text-[#A3241B]">{d.error}</span>}
          </>
        }
        actions={
          <>
            <SimButton size="sm" onClick={() => void rerun("ingest")}>
              <RotateCcw /> Re-extract
            </SimButton>
            <SimButton size="sm" onClick={() => void rerun("analyse")} disabled={!ready}>
              <Play /> Re-analyse
            </SimButton>
          </>
        }
      />
      {actionError && <p className="text-sm text-[#A3241B]">{actionError}</p>}

      <ol className="flex flex-wrap gap-4 rounded-xl border border-lx-line bg-white px-5 py-4">
        <Step done active={false} label="Uploaded" />
        <Step done={ready} active={!ready && d.status !== "failed"} label="Extracted" hint={ready ? "Text, sections, embeddings" : d.status} />
        <Step
          done={analysed}
          active={ready && !analysed && intel.data?.status !== "failed"}
          label="Analysed"
          hint={intel.data?.status === "failed" ? "failed" : intel.data?.stage ?? intel.data?.status}
        />
        <Step done={generated} active={brochures.some((b) => GENERATING.has(b.generation_status))} label="Generated" />
        <Step done={published} active={false} label="Published" />
      </ol>
      {intel.data?.error && <p className="text-sm text-[#A3241B]">Analysis error: {intel.data.error}</p>}

      {showSwarm && swarm && <SwarmOverlay roleIds={swarm.roles} keywords={swarm.keywords} docName={d.filename} onSkip={() => setSwarm(null)} />}

      <GeneratePanel
        docId={docId}
        ready={ready}
        onStart={(roles, keywords) => {
          setInflight(true);
          setMinElapsed(false);
          window.setTimeout(() => setMinElapsed(true), SWARM_MS + 2000);
          setSwarm({ roles, keywords });
        }}
        onSettled={(ok) => {
          setInflight(false);
          if (!ok) setSwarm(null);
        }}
        onGenerated={() => {
          folder.reload();
          setTab("brochures");
        }}
      />

      <Tabs
        idBase="live-doc"
        value={tab}
        onValueChange={setTab}
        items={[
          { id: "overview", label: "Intelligence" },
          { id: "stakeholders", label: "Stakeholders" },
          { id: "friction", label: "Furrow friction" },
          { id: "brochures", label: `Brochures${brochures.length ? ` (${brochures.length})` : ""}` },
        ]}
      />
      <TabPanel idBase="live-doc" id="overview" value={tab}>
        {intel.data && analysed ? (
          <Overview intel={intel.data} />
        ) : (
          <AnalysisPending intel={intel.data} error={intel.error} />
        )}
      </TabPanel>
      <TabPanel idBase="live-doc" id="stakeholders" value={tab}>
        {intel.data && analysed ? <Stakeholders intel={intel.data} /> : <AnalysisPending intel={intel.data} error={intel.error} />}
      </TabPanel>
      <TabPanel idBase="live-doc" id="friction" value={tab}>
        {ready ? <Friction docId={docId} version={intel.data?.status ?? ""} /> : <AnalysisPending intel={intel.data} error={intel.error} />}
      </TabPanel>
      <TabPanel idBase="live-doc" id="brochures" value={tab}>
        {brochures.length === 0 ? (
          <EmptyState title="No brochures yet" description="Pick stakeholders above and generate." />
        ) : (
          <Section flush>
            <ul className="divide-y divide-lx-line">
              {brochures.map((b) => (
                <BrochureRow key={b.id} b={b} />
              ))}
            </ul>
          </Section>
        )}
      </TabPanel>
    </div>
  );
}

function AnalysisPending({ intel, error }: { intel: Intelligence | null; error: string | null }) {
  if (error && !intel) return <p className="text-sm text-[#A3241B]">{error}</p>;
  if (intel?.status === "failed") return <EmptyState title="Analysis failed" description={intel.error ?? "Try Re-analyse."} />;
  return (
    <EmptyState
      icon={<Loader2 className="size-6 animate-spin text-lx-muted" />}
      title="Analysing the document"
      description={intel?.stage ? `Stage: ${intel.stage}` : "Extraction and analysis run in the background. This page updates on its own."}
    />
  );
}
