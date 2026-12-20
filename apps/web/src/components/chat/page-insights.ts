/**
 * Local, deterministic page tools for the reader chat: figures and structure for "Visualise", and a
 * figures + key-terms comparison against an uploaded file for "Compare". Nothing leaves the browser.
 */
import { blockPlainText } from "@/lib/block-text";
import type { Block, Page } from "@/lib/types";

export type FigureKind = "money" | "percent" | "duration" | "count";

export interface Figure {
  /** As written, e.g. "₹4,50,000", "35%", "10 weeks". */
  text: string;
  kind: FigureKind;
  /** Comparable value: rupees/dollars, percent, days, or the plain number. */
  value: number;
  /** A few words around the figure, for a label. */
  label: string;
}

const MONEY = /(?:₹|rs\.?\s?|inr\s?|\$|usd\s?)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:lakh|crore|cr|k|m|mn|million|bn|billion))?/gi;
const PERCENT = /\d+(?:\.\d+)?\s?%/g;
const DURATION = /\d+(?:\.\d+)?(?:\s?[–-]\s?\d+)?\s?(?:hours?|hrs?|days?|weeks?|months?|years?|minutes?|mins?)\b/gi;
const COUNT = /\b\d{1,3}(?:,\d{2,3})+\b|\b\d{2,}(?:\.\d+)?\b/g;

const num = (s: string) => Number(s.replace(/[^\d.]/g, "")) || 0;

function moneyValue(t: string): number {
  const n = num(t.replace(/^[^\d]*/, "").split(/\s/)[0]!);
  const m = t.toLowerCase();
  if (/crore|\bcr\b/.test(m)) return n * 1e7;
  if (/lakh/.test(m)) return n * 1e5;
  if (/\bbn\b|billion/.test(m)) return n * 1e9;
  if (/\bm\b|\bmn\b|million/.test(m)) return n * 1e6;
  if (/\bk\b/.test(m)) return n * 1e3;
  return n;
}

function durationDays(t: string): number {
  const n = num(t.split(/[–-]/)[0]!);
  const u = t.toLowerCase();
  if (/hour|hr/.test(u)) return n / 24;
  if (/min/.test(u)) return n / 1440;
  if (/week/.test(u)) return n * 7;
  if (/month/.test(u)) return n * 30;
  if (/year/.test(u)) return n * 365;
  return n;
}

const STOP = new Set(
  "the and for with that this from will your their are was were have has had but not you our its can all any per each into over more than also only about which when where what who how they them then there these those such been being under after before most other some very would could should may might must upto within across between page".split(
    " ",
  ),
);

function labelAround(text: string, index: number, length: number): string {
  const before = text.slice(Math.max(0, index - 48), index).split(/[.;:\n]/).pop() ?? "";
  const after = text.slice(index + length, index + length + 40).split(/[.;:\n]/)[0] ?? "";
  const words = `${before.trim()} … ${after.trim()}`.replace(/\s+/g, " ").replace(/^… | …$/g, "").trim();
  return words.length > 70 ? `${words.slice(0, 68)}…` : words || "—";
}

/** Figures in a text, most specific kind first (a "35%" is not also counted as "35"). */
export function extractFigures(text: string, label?: string): Figure[] {
  const out: Figure[] = [];
  const taken: [number, number][] = [];
  const free = (i: number, l: number) => !taken.some(([a, b]) => i < b && i + l > a);
  const scan = (re: RegExp, kind: FigureKind, value: (t: string) => number) => {
    for (const m of text.matchAll(re)) {
      const t = m[0].trim();
      const i = m.index ?? 0;
      if (!free(i, m[0].length)) continue;
      if (kind === "count" && /^(19|20)\d{2}$/.test(t)) continue; // years
      taken.push([i, i + m[0].length]);
      out.push({ text: t, kind, value: value(t), label: label ?? labelAround(text, i, m[0].length) });
    }
  };
  scan(MONEY, "money", moneyValue);
  scan(PERCENT, "percent", num);
  scan(DURATION, "duration", durationDays);
  scan(COUNT, "count", num);
  const seen = new Set<string>();
  return out.filter((f) => {
    const k = `${f.kind}:${f.value}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** The page's most frequent content words. */
export function keyTerms(text: string, n = 12): string[] {
  const counts = new Map<string, number>();
  for (const raw of text.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []) {
    const w = raw.replace(/-+$/, "");
    if (w.length < 4) continue;
    if (STOP.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([w]) => w);
}

export interface PageInsights {
  pageId: string;
  title: string;
  figures: Figure[];
  /** Chart blocks already on the page. */
  charts: { title: string; kind: string; data: { label: string; value: number }[] }[];
  /** Tables with at least one numeric column, as label → value series. */
  tables: { title: string; series: { label: string; value: number }[]; column: string }[];
  structure: { type: Block["type"]; count: number }[];
  terms: string[];
  words: number;
}

/** Figures block by block, so a metric's figures are labelled with the metric's own name. */
function pageFigures(blocks: Block[]): Figure[] {
  const seen = new Set<string>();
  return blocks
    .flatMap((b) => {
      if (b.type === "metric") {
        const { label, value, unit, note } = b.content;
        return [
          ...extractFigures(`${value}${unit ? ` ${unit}` : ""}`, label),
          ...(note ? extractFigures(note, note.length > 48 ? `${note.slice(0, 46)}…` : note) : []),
        ];
      }
      return extractFigures(blockPlainText(b));
    })
    .filter((f) => {
      const k = `${f.kind}:${f.value}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

export function pageInsights(page: Page): PageInsights {
  const text = page.blocks.map(blockPlainText).join("\n");
  const charts = page.blocks.flatMap((b) =>
    b.type === "chart" ? [{ title: b.content.title, kind: b.content.kind, data: b.content.data.map((d) => ({ label: d.label, value: Number(d.value) || 0 })) }] : [],
  );
  const tables = page.blocks.flatMap((b) => {
    if (b.type !== "table") return [];
    const { columns, rows, caption } = b.content;
    for (let c = 1; c < columns.length; c++) {
      const series = rows.map((r) => ({ label: String(r[0] ?? "").replace(/<[^>]*>/g, ""), value: num(String(r[c] ?? "")) }));
      if (series.filter((s) => s.value > 0).length >= 2) return [{ title: caption || columns[0] || "Table", column: columns[c]!, series }];
    }
    return [];
  });
  const counts = new Map<Block["type"], number>();
  for (const b of page.blocks) counts.set(b.type, (counts.get(b.type) ?? 0) + 1);
  return {
    pageId: page.id,
    title: page.title,
    figures: pageFigures(page.blocks),
    charts,
    tables,
    structure: [...counts.entries()].map(([type, count]) => ({ type, count })),
    terms: keyTerms(text),
    words: text.split(/\s+/).filter(Boolean).length,
  };
}

export interface Comparison {
  fileName: string;
  pageTitle: string;
  shared: Figure[];
  onlyPage: Figure[];
  onlyFile: Figure[];
  /** Same kind and a similar label, different value. */
  differ: { page: Figure; file: Figure }[];
  termsCovered: string[];
  termsMissing: string[];
}

/** How many label words two figures share (0 = unrelated). */
const overlap = (a: Figure, b: Figure) => {
  const wa = new Set((a.label.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.has(w)));
  return new Set((b.label.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => wa.has(w))).size;
};

export function comparePage(page: Page, fileName: string, fileText: string): Comparison {
  const pageText = page.blocks.map(blockPlainText).join("\n");
  const pf = pageFigures(page.blocks);
  const ff = extractFigures(fileText);
  const key = (f: Figure) => `${f.kind}:${f.value}`;
  const fileKeys = new Set(ff.map(key));
  const pageKeys = new Set(pf.map(key));
  const onlyPage = pf.filter((f) => !fileKeys.has(key(f)));
  const onlyFile = ff.filter((f) => !pageKeys.has(key(f)));
  const differ: Comparison["differ"] = [];
  // Pair each page figure with the best-matching file figure of the same kind; a file figure is used once.
  const used = new Set<Figure>();
  for (const p of onlyPage) {
    let best: Figure | undefined;
    let score = 0;
    for (const x of onlyFile) {
      if (x.kind !== p.kind || used.has(x)) continue;
      const o = overlap(p, x);
      if (o > score) [best, score] = [x, o];
    }
    if (best) {
      used.add(best);
      differ.push({ page: p, file: best });
    }
  }
  const lower = fileText.toLowerCase();
  const terms = keyTerms(pageText, 14);
  return {
    fileName,
    pageTitle: page.title,
    shared: pf.filter((f) => fileKeys.has(key(f))),
    onlyPage: onlyPage.filter((p) => !differ.some((d) => d.page === p)),
    onlyFile: onlyFile.filter((f) => !differ.some((d) => d.file === f)),
    differ,
    termsCovered: terms.filter((t) => lower.includes(t)),
    termsMissing: terms.filter((t) => !lower.includes(t)),
  };
}

/** Text of an uploaded file: PDF via pdf.js, HTML stripped, anything else read as text. */
export async function readFileText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 60); i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      pages.push(content.items.map((it) => ("str" in it ? it.str : "")).join(" "));
    }
    return pages.join("\n");
  }
  if (name.endsWith(".docx")) throw new Error("Word files aren’t supported yet. Save it as PDF or text and try again.");
  const text = await file.text();
  return name.endsWith(".html") || name.endsWith(".htm") ? text.replace(/<[^>]*>/g, " ") : text;
}
