import type { Block, BlockOf, Page } from "@/lib/types";

/** A metric value split so its number can count up: "₹2.4 Cr" → { prefix: "₹", value: 2.4, decimals: 1, suffix: " Cr" }. */
export interface CountableValue {
  prefix: string;
  value: number;
  decimals: number;
  grouped: boolean;
  suffix: string;
}

/**
 * The countable part of a metric, or null when counting would misrepresent it ("24/7", "v2.1.3",
 * "Q4 2026"): only one number, and nothing numeric around it.
 */
export function parseCountable(raw: string): CountableValue | null {
  const m = /^([^\d-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/.exec(raw.trim());
  if (!m) return null;
  const [, prefix = "", num = "", suffix = ""] = m;
  if (/\d/.test(prefix) || /\d/.test(suffix)) return null;
  if (num.includes(",") && !/^-?\d{1,3}(,\d{2,3})+(\.\d+)?$/.test(num)) return null;
  const value = Number(num.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return { prefix, value, decimals: num.split(".")[1]?.length ?? 0, grouped: num.includes(","), suffix };
}

export function formatCountable(v: CountableValue, n: number): string {
  const fixed = n.toFixed(v.decimals);
  if (!v.grouped) return `${v.prefix}${fixed}${v.suffix}`;
  const [int = "0", dec] = fixed.split(".");
  const grouped = Number(int).toLocaleString("en-IN");
  return `${v.prefix}${grouped}${dec ? `.${dec}` : ""}${v.suffix}`;
}

/** A page laid out for the stage: its headline, a lede, a row of metrics and everything else in order. */
export interface SlideParts {
  title: string;
  lede: BlockOf<"text"> | null;
  metrics: BlockOf<"metric">[];
  rest: Block[];
}

export function slideParts(page: Page): SlideParts {
  const blocks = page.blocks;
  const heading = blocks.find((b): b is BlockOf<"heading"> => b.type === "heading");
  const lede = blocks.find((b): b is BlockOf<"text"> => b.type === "text") ?? null;
  const metrics = blocks.filter((b): b is BlockOf<"metric"> => b.type === "metric");
  const rest = blocks.filter((b) => b !== heading && b !== lede && b.type !== "metric");
  return { title: heading?.content.text ?? page.title, lede, metrics, rest };
}

/** Seconds a slide stays up when playing: enough to read it, never a crawl. */
export function slideSeconds(page: Page | undefined): number {
  if (!page) return 7;
  const words = page.blocks.reduce((n, b) => n + JSON.stringify(b.content).split(/\s+/).length, 0);
  return Math.min(14, Math.max(6, 4 + words / 18));
}

/** Distinct source passages cited across the pages. */
export function citedPassages(pages: Page[]): number {
  return new Set(pages.flatMap((p) => p.blocks.flatMap((b) => b.source_chunk_ids))).size;
}
