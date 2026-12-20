/**
 * Brochure translation for the demo (no backend): Google's public web-translate endpoint, called
 * from the browser. Every string is cached per language (memory + localStorage), so only text that
 * is new or was edited in Studio is ever sent again. Numbers, currency and symbols are left as-is.
 */
import type { Block, Page } from "@/lib/types";

const ENDPOINT = "https://translate.googleapis.com/translate_a/single";
const STORAGE_KEY = "less.translations.v1";
/** Characters per request (sent as a POST body, so batches can be large). */
const BATCH_CHARS = 4500;
const timing = { retryDelaysMs: [1500, 4000], requestGapMs: 300 };

export class TranslationError extends Error {}

// ------------------------------------------------------------------ cache

const cache = new Map<string, string>();
let loaded = false;
let revision = 0;
const listeners = new Set<() => void>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

const keyOf = (lang: string, text: string) => `${lang}\u0000${text}`;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, string>)) cache.set(k, v);
  } catch {
    // Corrupt or unavailable storage: start empty.
  }
}

function persist() {
  if (typeof window === "undefined") return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)));
    } catch {
      // Quota exceeded: the in-memory cache still works for this visit.
    }
  }, 300);
}

function bump() {
  revision += 1;
  listeners.forEach((l) => l());
}

export function subscribeTranslations(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const translationRevision = () => revision;

/** Cached translation of one segment, or undefined. */
export function cached(text: string, lang: string): string | undefined {
  if (lang === "en") return text;
  load();
  return cache.get(keyOf(lang, text));
}

// ------------------------------------------------------------------ segments

/** Nothing to translate: no letters at all (numbers, money, percentages, dashes). */
export function isUntranslatable(s: string) {
  return !/\p{L}/u.test(s);
}

/** Segments are single-line (batches are joined on newlines); surrounding whitespace is kept aside. */
function normalise(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

// ------------------------------------------------------------------ network
//
// The endpoint throttles bursts (a throttled reply carries no CORS header, so the browser reports
// it as a network error). So: POST (large batches, few requests), one request at a time across the
// whole page, and retries with backoff.

async function requestOne(text: string, lang: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${ENDPOINT}?client=gtx&sl=en&tl=${encodeURIComponent(lang)}&dt=t`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: `q=${encodeURIComponent(text)}`,
    });
  } catch {
    throw new TranslationError("Google Translate is busy or temporarily blocking this network.");
  }
  if (!res.ok) {
    throw new TranslationError(
      res.status === 429 ? "Google Translate is temporarily blocking this network." : `Translation failed (${res.status}).`,
    );
  }
  const data = (await res.json()) as [Array<[string, ...unknown[]]>, ...unknown[]];
  return (data[0] ?? []).map((s) => s[0]).join("");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function requestWithRetry(text: string, lang: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await requestOne(text, lang);
    } catch (e) {
      const delay = timing.retryDelaysMs[attempt];
      if (delay === undefined || !(e instanceof TranslationError)) throw e;
      await sleep(delay);
    }
  }
}

/** One request in flight at a time, page-wide. */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.then(
    () => sleep(timing.requestGapMs),
    () => sleep(timing.requestGapMs),
  );
  return run;
}

/** Translate a batch joined on newlines; if the line count drifts, split it in half and retry. */
async function requestBatch(segments: string[], lang: string): Promise<string[]> {
  const out = (await enqueue(() => requestWithRetry(segments.join("\n"), lang))).split("\n").map(normalise);
  if (out.length === segments.length && out.every(Boolean)) return out;
  if (segments.length === 1) return [normalise(out.join(" ")) || segments[0]!];
  const mid = Math.ceil(segments.length / 2);
  return [...(await requestBatch(segments.slice(0, mid), lang)), ...(await requestBatch(segments.slice(mid), lang))];
}

const inflight = new Map<string, Promise<void>>();

/** Translate every uncached segment into `lang` and store the results (partial results are kept). */
export async function translateSegments(texts: Iterable<string>, lang: string): Promise<void> {
  if (lang === "en") return;
  load();
  const waits: Promise<void>[] = [];
  const todo: string[] = [];
  for (const t of new Set(texts)) {
    if (!t || isUntranslatable(t) || cache.has(keyOf(lang, t))) continue;
    const pending = inflight.get(keyOf(lang, t));
    if (pending) waits.push(pending);
    else todo.push(t);
  }

  const batches: string[][] = [];
  let cur: string[] = [];
  let size = 0;
  for (const t of todo) {
    if (cur.length && size + t.length > BATCH_CHARS) {
      batches.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(t);
    size += t.length + 1;
  }
  if (cur.length) batches.push(cur);

  const jobs = batches.map(async (batch) => {
    const out = await requestBatch(batch, lang);
    batch.forEach((src, i) => cache.set(keyOf(lang, src), out[i]!));
    persist();
    bump();
  });
  batches.forEach((batch, i) => batch.forEach((t) => inflight.set(keyOf(lang, t), jobs[i]!)));
  try {
    // allSettled: one failed batch must not hide the ones that succeeded.
    const results = await Promise.allSettled([...jobs, ...waits]);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
    if (failed) throw failed.reason;
  } finally {
    todo.forEach((t) => inflight.delete(keyOf(lang, t)));
  }
}

// ------------------------------------------------------------------ brochure content

/** Text nodes of an HTML fragment (client only; returns [] during SSR). */
function htmlTextNodes(html: string): { doc: Document; nodes: Text[] } | null {
  if (typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const nodes: Text[] = [];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (normalise(n.textContent ?? "")) nodes.push(n as Text);
  return { doc, nodes };
}

type Mapper = (text: string) => string;

/** Apply `plain` to every plain string and `html` to every HTML fragment in a block. */
function mapBlock(b: Block, plain: Mapper, html: Mapper): Block {
  switch (b.type) {
    case "heading":
      return { ...b, content: { ...b.content, text: plain(b.content.text) } };
    case "text":
      return { ...b, content: { ...b.content, html: html(b.content.html) } };
    case "list":
      return { ...b, content: { ...b.content, items: b.content.items.map(html) } };
    case "table":
      return {
        ...b,
        content: {
          ...b.content,
          columns: b.content.columns.map(plain),
          rows: b.content.rows.map((r) => r.map(plain)),
          caption: b.content.caption && plain(b.content.caption),
        },
      };
    case "image":
      return { ...b, content: { ...b.content, alt: plain(b.content.alt), caption: b.content.caption && plain(b.content.caption) } };
    case "callout":
      return { ...b, content: { ...b.content, title: plain(b.content.title), body: html(b.content.body) } };
    case "metric":
      return {
        ...b,
        content: {
          ...b.content,
          label: plain(b.content.label),
          value: plain(b.content.value),
          unit: b.content.unit && plain(b.content.unit),
          note: b.content.note && plain(b.content.note),
        },
      };
    case "chart":
      return {
        ...b,
        content: { ...b.content, title: plain(b.content.title), data: b.content.data.map((d) => ({ ...d, label: plain(d.label) })) },
      };
  }
}

function mapPage(p: Page, plain: Mapper, html: Mapper): Page {
  return { ...p, title: plain(p.title), blocks: p.blocks.map((b) => mapBlock(b, plain, html)) };
}

/** Every segment the pages need translated (HTML is split into its text nodes). */
export function collectSegments(pages: Page[]): string[] {
  const out = new Set<string>();
  const plain: Mapper = (s) => {
    const n = normalise(s);
    if (n && !isUntranslatable(n)) out.add(n);
    return s;
  };
  const html: Mapper = (s) => {
    const parsed = htmlTextNodes(s);
    if (!parsed) return plain(s);
    parsed.nodes.forEach((n) => plain(n.textContent ?? ""));
    return s;
  };
  pages.forEach((p) => mapPage(p, plain, html));
  return [...out];
}

/** Keep leading/trailing whitespace of the source around the translation. */
function withSpacing(src: string, translated: string) {
  const lead = /^\s*/.exec(src)![0];
  const trail = /\s*$/.exec(src)![0];
  return lead + translated + trail;
}

/** Translate one plain string from the cache (source text when not cached yet). */
export function translateText(s: string, lang: string): string {
  if (lang === "en") return s;
  const n = normalise(s);
  const t = n && cached(n, lang);
  return t ? withSpacing(s, t) : s;
}

function translateHtml(s: string, lang: string): string {
  const parsed = htmlTextNodes(s);
  if (!parsed) return translateText(s, lang);
  parsed.nodes.forEach((n) => {
    n.textContent = translateText(n.textContent ?? "", lang);
  });
  return parsed.doc.body.innerHTML;
}

/** Pages with every cached segment translated; ids and structure are unchanged. */
export function translatePages(pages: Page[], lang: string): Page[] {
  if (lang === "en") return pages;
  return pages.map((p) =>
    mapPage(
      p,
      (s) => translateText(s, lang),
      (s) => translateHtml(s, lang),
    ),
  );
}

/** Test hook. */
export function __resetTranslationCache() {
  timing.retryDelaysMs = [0, 0];
  timing.requestGapMs = 0;
  cache.clear();
  inflight.clear();
  loaded = true;
  revision = 0;
}
