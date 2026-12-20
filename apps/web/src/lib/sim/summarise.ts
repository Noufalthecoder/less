/**
 * "Summarise" for the simulated reader: three short bullets built from the page itself
 * (its headline, its figures, then its key point), each traced to the blocks it came from.
 * Used when the live model is off, so the chip still gives a grounded answer in the demo.
 */
import { blockPlainText } from "@/lib/block-text";
import type { Block, Page } from "@/lib/types";

export const SUMMARY_RE = /\bsummar(?:ise|ize|y)\b/i;

const MAX = 150;

function clip(s: string): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= MAX) return t;
  const cut = t.slice(0, MAX);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:—–-]+$/, "")}…`;
}

const firstSentence = (s: string) => s.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/)[0] ?? "";
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
const end = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

function metricPhrase(b: Extract<Block, { type: "metric" }>): string {
  const { label, value, unit } = b.content;
  return `${value}${unit ? ` ${unit}` : ""} ${lower(label)}`;
}

export interface PageSummary {
  text: string;
  chunkIds: string[];
}

export function summarisePage(page: Page): PageSummary {
  const bullets: string[] = [];
  const used: Block[] = [];
  const take = (b: Block | undefined, text: string) => {
    if (!text.trim() || bullets.length >= 3) return;
    bullets.push(end(clip(text)));
    if (b) used.push(b);
  };

  // 1. What the page says: its headline, else its first sentence.
  const heading = page.blocks.find((b) => b.type === "heading");
  const firstText = page.blocks.find((b) => b.type === "text");
  if (heading) take(heading, blockPlainText(heading));
  else if (firstText) take(firstText, firstSentence(blockPlainText(firstText)));
  else take(undefined, page.title);

  // 2. The numbers: up to three metrics, else the largest value of the first chart.
  const metrics = page.blocks.filter((b): b is Extract<Block, { type: "metric" }> => b.type === "metric").slice(0, 3);
  const chart = page.blocks.find((b): b is Extract<Block, { type: "chart" }> => b.type === "chart");
  if (metrics.length) {
    bullets.push(end(clip(metrics.map(metricPhrase).join(" · "))));
    used.push(...metrics);
  } else if (chart && chart.content.data.length) {
    const values = chart.content.data.map((d) => Number(d.value) || 0);
    const top = chart.content.data[values.indexOf(Math.max(...values))]!;
    // A process diagram (no real values) reads as its steps; a real chart as its largest value.
    if (Math.max(...values) <= 0 || new Set(values).size === 1) take(chart, `${chart.content.title}: ${chart.content.data.map((d) => d.label).join(" → ")}`);
    else take(chart, `${chart.content.title}: ${top.label} is the largest at ${top.value}${chart.content.unit ?? ""}`);
  }

  // 3. The key point: a callout, else the list, else the first sentence of a text block not used yet.
  const callout = page.blocks.find((b) => b.type === "callout");
  const list = page.blocks.find((b) => b.type === "list");
  if (callout && callout.type === "callout") take(callout, `${callout.content.title}: ${firstSentence(callout.content.body.replace(/<[^>]*>/g, " "))}`);
  if (list && list.type === "list") take(list, list.content.items.slice(0, 2).map((i) => i.replace(/<[^>]*>/g, "").trim()).join("; "));
  for (const b of page.blocks) {
    if (bullets.length >= 3) break;
    if (b.type !== "text" || used.includes(b)) continue;
    const s = firstSentence(blockPlainText(b));
    if (bullets.every((x) => !x.startsWith(s.slice(0, 30)))) take(b, s);
  }

  return {
    text: `${page.title}, in ${bullets.length === 1 ? "one point" : `${bullets.length} points`}:\n${bullets.map((x) => `• ${x}`).join("\n")}`,
    chunkIds: [...new Set(used.flatMap((b) => b.source_chunk_ids))],
  };
}
