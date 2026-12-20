/**
 * Prompt-based editing helpers: map a block to the plain text sent to the model and back,
 * client-side preservation checks (used for the offline sample), and a deterministic canned rewrite.
 */
import type { RewriteChecks } from "@/lib/api";
import type { Block } from "@/lib/types";
import { compareFacts } from "./diff";

export const PROMPT_SUGGESTIONS: { label: string; instruction: string; note?: string }[] = [
  { label: "Simplify, keep values", instruction: "Simplify the pricing table without changing the values." },
  { label: "For a non-technical executive", instruction: "Explain this for a non-technical executive." },
  { label: "Comparison cards", instruction: "Turn these benefits into comparison cards.", note: "text only" },
  { label: "Shorter, keep commitments", instruction: "Reduce the text while preserving all commitments." },
];

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Block types the AI edit can round-trip as text. */
export function isRewritable(block: Block): boolean {
  return ["heading", "text", "list", "callout", "table", "metric"].includes(block.type);
}

/** Plain text sent to the model for a block. */
export function blockToEditableText(block: Block): string {
  switch (block.type) {
    case "heading":
      return block.content.text;
    case "text":
      return decode(
        block.content.html
          .replace(/<\/(p|li|h\d)>\s*/gi, "\n\n")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<[^>]*>/g, ""),
      )
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    case "list":
      return block.content.items.map((i) => `- ${i}`).join("\n");
    case "callout":
      return block.content.body;
    case "metric":
      return block.content.note ?? "";
    case "table":
      return [block.content.columns, ...block.content.rows].map((r) => r.join(" | ")).join("\n");
    default:
      return "";
  }
}

export type ApplyResult = { ok: true; block: Block } | { ok: false; reason: string };

/** Map rewritten text back onto the block, keeping its id, type, evidence and lock state. */
export function applyEditableText(block: Block, text: string): ApplyResult {
  const raw = text.trim();
  const t = block.type === "text" ? raw : raw.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/gm, "");
  if (!t) return { ok: false, reason: "The rewrite is empty." };
  switch (block.type) {
    case "heading":
      return { ok: true, block: { ...block, content: { ...block.content, text: t.replace(/\s*\n+\s*/g, " ") } } };
    case "text": {
      const inline = (s: string) => escape(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*\*/g, "");
      const html = t
        .split(/\n{2,}/)
        .map((para) => {
          const lines = para.split(/\n/).map((l) => l.trim()).filter(Boolean);
          if (lines.length > 1 && lines.every((l) => /^(?:[-*•]|\d+[.)])\s+/.test(l)))
            return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^(?:[-*•]|\d+[.)])\s+/, ""))}</li>`).join("")}</ul>`;
          return `<p>${inline(lines.join(" "))}</p>`;
        })
        .join("");
      return { ok: true, block: { ...block, content: { html } } };
    }
    case "list": {
      const items = t
        .split(/\n+/)
        .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
        .filter(Boolean);
      return items.length ? { ok: true, block: { ...block, content: { ...block.content, items } } } : { ok: false, reason: "No list items found." };
    }
    case "callout":
      return { ok: true, block: { ...block, content: { ...block.content, body: t } } };
    case "metric":
      return { ok: true, block: { ...block, content: { ...block.content, note: t } } };
    case "table": {
      const rows = t
        .split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l && !/^\|?\s*:?-{2,}/.test(l))
        .map((l) =>
          l
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim()),
        );
      const [columns, ...body] = rows;
      if (!columns || columns.length < 2 || body.length === 0 || body.some((r) => r.length !== columns.length))
        return { ok: false, reason: "The rewrite doesn't map back to table rows. Copy it, or try again." };
      return { ok: true, block: { ...block, content: { ...block.content, columns, rows: body } } };
    }
    default:
      return { ok: false, reason: "This block type can't be rewritten as text." };
  }
}

const COMMITMENT_TERMS = [
  "guarantee",
  "uptime",
  "SLA",
  "one-time",
  "per month",
  "per year",
  "included",
  "excluded",
  "billed separately",
  "within",
  "minimum",
  "at least",
  "termination",
  "renewal",
];
const CURRENCY_RE = /₹|INR|Rs\.?|\$|USD|€|EUR|£|GBP/g;
const DATE_RE = /\b\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{4}\b/gi;

const currencyCode = (c: string) => (/₹|INR|Rs/.test(c) ? "INR" : /\$|USD/.test(c) ? "USD" : /€|EUR/.test(c) ? "EUR" : "GBP");

/** Client-side mirror of the server checks (used for the offline sample and as a sanity net). */
export function localChecks(before: string, after: string): RewriteChecks {
  const facts = compareFacts(before, after);
  const dateMissing = (before.match(DATE_RE) ?? []).filter((d) => !after.toLowerCase().includes(d.toLowerCase()));
  const curBefore = new Set((before.match(CURRENCY_RE) ?? []).map(currencyCode));
  const curAfter = new Set((after.match(CURRENCY_RE) ?? []).map(currencyCode));
  const curMissing = [...curBefore].filter((c) => !curAfter.has(c));
  const lowA = after.toLowerCase();
  const lowB = before.toLowerCase();
  const commitmentsMissing = COMMITMENT_TERMS.filter((t) => lowB.includes(t.toLowerCase()) && !lowA.includes(t.toLowerCase()));
  const numericMissing = facts.missing.filter((f) => !/[A-Za-z]{3}\s\d{4}$/.test(f.raw));
  const numericAdded = facts.added.filter((f) => !/[A-Za-z]{3}\s\d{4}$/.test(f.raw));
  return {
    numbers_preserved: numericMissing.length === 0 && numericAdded.length === 0,
    dates_preserved: dateMissing.length === 0,
    currency_preserved: curMissing.length === 0,
    commitments_preserved: commitmentsMissing.length === 0,
    missing: [...numericMissing.map((f) => f.raw), ...dateMissing, ...curMissing, ...commitmentsMissing],
    added: numericAdded.map((f) => f.raw),
  };
}

export function checksPassed(c: RewriteChecks): boolean {
  return c.numbers_preserved && c.dates_preserved && c.currency_preserved && c.commitments_preserved !== false;
}

const PLAIN: [RegExp, string][] = [
  [/\bin order to\b/gi, "to"],
  [/\bat this point in time\b/gi, "now"],
  [/\butili[sz]e\b/gi, "use"],
  [/\bapproximately\b/gi, "about"],
  [/\bmaterially\b/gi, "well"],
  [/\bclassifies\b/gi, "sorts"],
  [/\bretrieves\b/gi, "looks up"],
  [/\(RAG\)/g, ""],
  [/\bconfiguration\b/gi, "set-up"],
  [/\bcontainment rate\b/gi, "share of queries resolved without an agent"],
  [/\s+,/g, ","],
  [/\s{2,}/g, " "],
];

/**
 * Deterministic canned rewrite used when the model is unreachable. It never invents values:
 * it only swaps plain-English phrasing, or uses a reviewed suggestion supplied by Furrow AI.
 */
export function offlineRewrite(text: string, instruction: string, suggested?: string): string {
  if (suggested) return suggested;
  let out = text;
  for (const [re, rep] of PLAIN) out = out.replace(re, rep);
  if (/reduce|shorter|shorten|concise/i.test(instruction)) {
    out = out
      .split(/\n+/)
      .map((line) => line.replace(/,? (?:which|that) (?:is|are) /g, ", ").replace(/\b(?:also|really|very|fully)\s/gi, ""))
      .join("\n");
  }
  return out.trim();
}
