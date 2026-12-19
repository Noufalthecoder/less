"use client";

import { Check, ExternalLink, FileText, Loader2, Lock, Save, Send } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { type AskTarget, BrochureRenderer } from "@/components/brochure/BrochureRenderer";
import { ErrorScreen, LoadingScreen } from "@/components/StatusScreen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { demoBrochure } from "@/lib/fixtures/demo-brochure";
import type { Block, Brochure, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEMO_ID = "demo";
const POLL_MS = 3000;
const MAX_POLLS = 60;

type LoadState =
  | { kind: "loading"; generating: boolean }
  | { kind: "error"; message: string }
  | { kind: "ready" };

export function Studio({ brochureId }: { brochureId: string }) {
  const isDemo = brochureId === DEMO_ID;
  const [load, setLoad] = React.useState<LoadState>({ kind: "loading", generating: false });
  const [brochure, setBrochure] = React.useState<Brochure | null>(null);
  const [activePageId, setActivePageId] = React.useState<string | null>(null);
  const [drafts, setDrafts] = React.useState<Record<string, Page>>({});
  const [selected, setSelected] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveMsg, setSaveMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [shareToken, setShareToken] = React.useState<string | null>(null);

  // Load the brochure; if generation is still running (404 / no pages yet) poll until it appears.
  React.useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let polls = 0;

    const accept = (b: Brochure) => {
      const pages = [...b.pages].sort((x, y) => x.order - y.order);
      setBrochure({ ...b, pages });
      setActivePageId((id) => id ?? pages[0]?.id ?? null);
      setLoad({ kind: "ready" });
    };

    const fetchOnce = async () => {
      if (isDemo) {
        accept(structuredClone(demoBrochure));
        return;
      }
      try {
        const b = await api.getBrochure(brochureId);
        if (cancelled) return;
        if (b.pages.length > 0) return accept(b);
        throw new ApiError(404, "Brochure has no pages yet");
      } catch (e) {
        if (cancelled) return;
        const pending = e instanceof ApiError && (e.status === 404 || e.status === 409 || e.status === 202);
        if (pending && polls++ < MAX_POLLS) {
          setLoad({ kind: "loading", generating: true });
          timer = window.setTimeout(fetchOnce, POLL_MS);
        } else {
          setLoad({ kind: "error", message: e instanceof Error ? e.message : "Failed to load brochure" });
        }
      }
    };
    void fetchOnce();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [brochureId, isDemo]);

  const dirtyIds = Object.keys(drafts);
  const dirty = dirtyIds.length > 0;

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const basePage = brochure?.pages.find((p) => p.id === activePageId);
  const page = activePageId ? (drafts[activePageId] ?? basePage) : undefined;

  const updateDraft = (fn: (p: Page) => Page) => {
    if (!page) return;
    setDrafts((d) => ({ ...d, [page.id]: fn(d[page.id] ?? page) }));
    setSaveMsg(null);
  };

  const save = React.useCallback(async () => {
    if (!brochure || !page || !drafts[page.id] || saving) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const body = { title: page.title, blocks: page.blocks };
      const saved: Page = isDemo ? { ...page } : await api.updatePage(brochure.id, page.id, body);
      setBrochure((b) => (b ? { ...b, pages: b.pages.map((p) => (p.id === saved.id ? saved : p)) } : b));
      setDrafts((d) => {
        const next = { ...d };
        delete next[saved.id];
        return next;
      });
      setSaveMsg({ ok: true, text: isDemo ? "Saved (demo, not persisted)" : "Saved" });
    } catch (e) {
      setSaveMsg({ ok: false, text: e instanceof Error ? e.message : "Save failed" });
    } finally {
      setSaving(false);
    }
  }, [brochure, drafts, isDemo, page, saving]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const publish = async () => {
    if (!brochure || dirty) return;
    setPublishing(true);
    try {
      if (isDemo) {
        setShareToken(DEMO_ID);
      } else {
        const res = await api.publishBrochure(brochure.id);
        setShareToken(res.share_token);
        setBrochure((b) => (b ? { ...b, status: "published", version: res.version } : b));
      }
    } catch (e) {
      setSaveMsg({ ok: false, text: e instanceof Error ? `Publish failed: ${e.message}` : "Publish failed" });
    } finally {
      setPublishing(false);
    }
  };

  if (load.kind === "loading") {
    return <LoadingScreen label={load.generating ? "Generating brochure… this can take a minute." : "Loading studio…"} />;
  }
  if (load.kind === "error" || !brochure) {
    return (
      <ErrorScreen
        title="Couldn't open the studio"
        message={load.kind === "error" ? load.message : "Unknown error"}
        action={
          <Link href="/documents" className="text-sm underline underline-offset-4">
            Back to documents
          </Link>
        }
      />
    );
  }

  const shareHref = shareToken ? (shareToken === DEMO_ID ? "/demo" : `/b/${encodeURIComponent(shareToken)}`) : null;

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <Link href="/" className="text-sm font-semibold tracking-tight">
          LESS.
        </Link>
        <span className="text-muted-foreground" aria-hidden>
          /
        </span>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{brochure.title}</h1>
        <Badge variant={brochure.status === "published" ? "success" : "secondary"}>
          {brochure.status} · v{brochure.version}
        </Badge>
        {saveMsg && (
          <span className={cn("text-xs", saveMsg.ok ? "text-emerald-700" : "text-destructive")} role="status">
            {saveMsg.ok && <Check className="mr-1 inline size-3.5" aria-hidden />}
            {saveMsg.text}
          </span>
        )}
        <Button size="sm" onClick={() => void save()} disabled={!page || !drafts[page.id] || saving}>
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} Save
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void publish()}
          disabled={dirty || publishing}
          title={dirty ? "Save all pages before publishing" : undefined}
        >
          {publishing ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />} Publish
        </Button>
        {shareHref && (
          <Button size="sm" variant="link" asChild>
            <Link href={shareHref} target="_blank">
              Open link <ExternalLink aria-hidden />
            </Link>
          </Button>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <nav aria-label="Pages" className="hidden w-60 shrink-0 overflow-y-auto border-r bg-muted/30 p-3 md:block">
          <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Pages</p>
          <ol className="space-y-1">
            {brochure.pages.map((p, i) => {
              const d = drafts[p.id];
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePageId(p.id);
                      setSelected(null);
                    }}
                    aria-current={p.id === activePageId ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      p.id === activePageId ? "bg-background font-medium shadow-xs ring-1 ring-border" : "hover:bg-background/60",
                    )}
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">
                      {i + 1}. {(d ?? p).title}
                    </span>
                    {d && <span className="size-2 rounded-full bg-amber-500" aria-label="Unsaved changes" />}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <main className="min-w-0 flex-1 overflow-y-auto bg-muted/20">
          {/* Mobile page picker */}
          <div className="border-b bg-background p-3 md:hidden">
            <label htmlFor="studio-page" className="sr-only">
              Page
            </label>
            <select
              id="studio-page"
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={activePageId ?? ""}
              onChange={(e) => setActivePageId(e.target.value)}
            >
              {brochure.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {page && (
            <div className="mx-auto my-8 max-w-4xl rounded-lg border bg-background px-6 py-10 shadow-xs md:px-12">
              <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center gap-3">
                <label htmlFor="page-title" className="sr-only">
                  Page title
                </label>
                <Input
                  id="page-title"
                  value={page.title}
                  onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
                  className="h-8 max-w-sm border-transparent px-1 text-sm font-medium text-muted-foreground hover:border-input"
                />
                {page.role_tags.map((t) => (
                  <Badge key={t} variant="outline">
                    {t}
                  </Badge>
                ))}
                {page.blocks.some((b) => b.locked) && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Lock className="size-3" aria-hidden /> Locked blocks can be moved but not edited
                  </span>
                )}
              </div>
              <BrochureRenderer
                brochure={brochure}
                page={page}
                mode="edit"
                selectedBlockId={selected}
                onSelectBlock={(t: AskTarget | null) => setSelected(t?.block.id ?? null)}
                onBlocksChange={(blocks: Block[]) => updateDraft((p) => ({ ...p, blocks }))}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
