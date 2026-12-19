/**
 * Text, block and version diffing for Studio (AI edit preview) and Versions (compare).
 * Pure functions — no React, no store.
 */
import { blockPlainText } from "@/lib/block-text";
import type { Block, Page } from "@/lib/types";

/** Plain text of a block for diffing/display (chart values rounded to 2 decimals). */
export function blockText(block: Block): string {
  if (block.type === "chart")
    return `${block.content.title}: ${block.content.data.map((d) => `${d.label} ${Math.round(d.value * 100) / 100}`).join(", ")}`;
  return blockPlainText(block);
}

// ------------------------------------------------------------------ word diff

export type DiffOp = "same" | "add" | "del";
export interface DiffSegment {
  op: DiffOp;
  text: string;
}

const tokenize = (s: string) => s.replace(/\n/g, " \n ").split(/[ \t]+/).filter(Boolean);

/** Join two diff texts with a space, except around line breaks. */
export function joinTokens(a: string, b: string): string {
  if (!a) return b;
  return a.endsWith("\n") || b.startsWith("\n") ? a + b : `${a} ${b}`;
}

/**
 * Word-level diff (LCS). Segments are merged per op and joined with single spaces,
 * so rendering `segments.map(s => s.text).join(" ")` per side reproduces each text.
 */
export function wordDiff(before: string, after: string): DiffSegment[] {
  const a = tokenize(before);
  const b = tokenize(after);
  const n = a.length;
  const m = b.length;
  // dp[i][j] = LCS length of a[i:] and b[j:]
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = dp[i]!;
    const next = dp[i + 1]!;
    for (let j = m - 1; j >= 0; j--) row[j] = a[i] === b[j] ? next[j + 1]! + 1 : Math.max(next[j]!, row[j + 1]!);
  }
  const lcs = (i: number, j: number) => dp[i]![j]!;

  const out: DiffSegment[] = [];
  const emit = (op: DiffOp, word: string) => {
    const last = out[out.length - 1];
    if (last && last.op === op) last.text = joinTokens(last.text, word);
    else out.push({ op, text: word });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      emit("same", a[i]!);
      i++;
      j++;
    } else if (lcs(i + 1, j) >= lcs(i, j + 1)) emit("del", a[i++]!);
    else emit("add", b[j++]!);
  }
  while (i < n) emit("del", a[i++]!);
  while (j < m) emit("add", b[j++]!);
  return out;
}

/** Share of words unchanged (0–1). */
export function similarity(segments: DiffSegment[]): number {
  let same = 0;
  let total = 0;
  for (const s of segments) {
    const w = tokenize(s.text).filter((t) => t !== "\n").length;
    if (s.op === "same") same += w * 2;
    total += s.op === "same" ? w * 2 : w;
  }
  return total === 0 ? 1 : same / total;
}

// ------------------------------------------------------------------ facts (numbers, money, dates)

const FACT_RE =
  /\b\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{4}\b|(?:₹|INR\s?|Rs\.?\s?|\$|USD\s?)?\d[\d,]*(?:\.\d+)?(?:\s?%|\s?(?:L|Cr|lakh|crore)\b)?/gi;

export interface Fact {
  /** As written, e.g. "₹1,20,000". */
  raw: string;
  /** Canonical comparison key: digits without grouping, plus a unit marker. "1,20,000" ≡ "120,000". */
  key: string;
}

export function extractFacts(text: string): Fact[] {
  const out: Fact[] = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(FACT_RE)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 9), m.index ?? 0);
    // Identifiers, not figures: "AES-256", "Year-1", "ISO/IEC 27001", "TLS 1.2", "OAuth 2.0", "M12".
    if (/[A-Za-z][-/]?$/.test(before) || /\b(?:TLS|OAuth|ISO(?:\/IEC)?|SOC|SAML|HTTP|v)\s?$/i.test(before)) continue;
    const raw = m[0].trim().replace(/[,.]$/, "");
    if (!/\d/.test(raw)) continue;
    const isMoney = /₹|INR|Rs|\$|USD/i.test(raw);
    const unit = /%/.test(raw) ? "%" : /\b(L|lakh)\b/i.test(raw) ? "L" : /\b(Cr|crore)\b/i.test(raw) ? "Cr" : "";
    const digits = raw.replace(/[^\d.]/g, "").replace(/\.0+$/, "");
    const key = /[A-Za-z]{3}\s\d{4}$/.test(raw) ? raw.toLowerCase() : `${isMoney ? "¤" : ""}${digits}${unit}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ raw, key });
  }
  return out;
}

export interface FactsDiff {
  missing: Fact[];
  added: Fact[];
}

/** Facts present in `before` but not `after` (missing) and vice versa (added). Money symbol-insensitive. */
export function compareFacts(before: string, after: string): FactsDiff {
  const strip = (k: string) => k.replace(/^¤/, "");
  const a = extractFacts(before);
  const b = extractFacts(after);
  const bKeys = new Set(b.map((f) => strip(f.key)));
  const aKeys = new Set(a.map((f) => strip(f.key)));
  return {
    missing: a.filter((f) => !bKeys.has(strip(f.key))),
    added: b.filter((f) => !aKeys.has(strip(f.key))),
  };
}

// ------------------------------------------------------------------ block / page / version diff

export type ChangeStatus = "same" | "changed" | "added" | "removed";

export interface BlockChange {
  id: string;
  status: ChangeStatus;
  before?: Block;
  after?: Block;
  /** Word diff of the plain text (changed blocks only). */
  words?: DiffSegment[];
  facts?: FactsDiff;
}

export interface PageChange {
  id: string;
  title: string;
  status: ChangeStatus;
  /** Moved to a different position in the page order. */
  moved: boolean;
  before?: Page;
  after?: Page;
  blocks: BlockChange[];
  counts: Record<Exclude<ChangeStatus, "same">, number>;
}

const blockEqual = (a: Block, b: Block) =>
  a.type === b.type && a.locked === b.locked && JSON.stringify(a.content) === JSON.stringify(b.content);

export function diffBlocks(before: Block[], after: Block[]): BlockChange[] {
  const beforeById = new Map(before.map((b) => [b.id, b]));
  const afterIds = new Set(after.map((b) => b.id));
  const out: BlockChange[] = [];
  // Walk the new order; removed blocks are inserted where they used to sit.
  const removedAt = new Map<number, Block[]>();
  before.forEach((b, idx) => {
    if (afterIds.has(b.id)) return;
    const prevKept = before.slice(0, idx).reverse().find((x) => afterIds.has(x.id));
    const anchor = prevKept ? after.findIndex((x) => x.id === prevKept.id) : -1;
    removedAt.set(anchor, [...(removedAt.get(anchor) ?? []), b]);
  });
  const pushRemoved = (anchor: number) =>
    removedAt.get(anchor)?.forEach((b) => out.push({ id: b.id, status: "removed", before: b }));
  pushRemoved(-1);
  after.forEach((b, idx) => {
    const prev = beforeById.get(b.id);
    if (!prev) out.push({ id: b.id, status: "added", after: b, facts: compareFacts("", blockText(b)) });
    else if (blockEqual(prev, b)) out.push({ id: b.id, status: "same", before: prev, after: b });
    else {
      const t0 = blockText(prev);
      const t1 = blockText(b);
      out.push({ id: b.id, status: "changed", before: prev, after: b, words: wordDiff(t0, t1), facts: compareFacts(t0, t1) });
    }
    pushRemoved(idx);
  });
  return out;
}

function countChanges(blocks: BlockChange[]) {
  return {
    changed: blocks.filter((b) => b.status === "changed").length,
    added: blocks.filter((b) => b.status === "added").length,
    removed: blocks.filter((b) => b.status === "removed").length,
  };
}

/** Page-by-page diff matched by page id, in the order of `after` (removed pages appended). */
export function diffPages(before: Page[], after: Page[]): PageChange[] {
  const beforeById = new Map(before.map((p) => [p.id, p]));
  const beforeOrder = before.map((p) => p.id);
  const afterOrder = after.map((p) => p.id).filter((id) => beforeById.has(id));
  const keptBefore = beforeOrder.filter((id) => afterOrder.includes(id));
  const out: PageChange[] = after.map((p) => {
    const prev = beforeById.get(p.id);
    if (!prev) {
      const blocks = diffBlocks([], p.blocks);
      return { id: p.id, title: p.title, status: "added", moved: false, after: p, blocks, counts: countChanges(blocks) };
    }
    const blocks = diffBlocks(prev.blocks, p.blocks);
    const counts = countChanges(blocks);
    const changed = counts.changed + counts.added + counts.removed > 0 || prev.title !== p.title;
    return {
      id: p.id,
      title: p.title,
      status: changed ? "changed" : "same",
      moved: keptBefore.indexOf(p.id) !== afterOrder.indexOf(p.id),
      before: prev,
      after: p,
      blocks,
      counts,
    };
  });
  for (const p of before)
    if (!after.some((x) => x.id === p.id)) {
      const blocks = diffBlocks(p.blocks, []);
      out.push({ id: p.id, title: p.title, status: "removed", moved: false, before: p, blocks, counts: countChanges(blocks) });
    }
  return out;
}

export interface FactChange {
  pageTitle: string;
  blockId: string;
  kind: "changed" | "removed" | "added";
  before: string[];
  after: string[];
}

/**
 * Facts check across two versions: did any number/amount/date in an existing block change,
 * disappear, or get introduced by a new block?
 */
export function factsAcrossVersions(before: Page[], after: Page[]): FactChange[] {
  const out: FactChange[] = [];
  for (const page of diffPages(before, after))
    for (const b of page.blocks) {
      if (b.status === "changed" && b.facts && (b.facts.missing.length || b.facts.added.length))
        out.push({
          pageTitle: page.title,
          blockId: b.id,
          kind: "changed",
          before: b.facts.missing.map((f) => f.raw),
          after: b.facts.added.map((f) => f.raw),
        });
      if (b.status === "removed" && b.before) {
        const f = extractFacts(blockText(b.before));
        if (f.length) out.push({ pageTitle: page.title, blockId: b.id, kind: "removed", before: f.map((x) => x.raw), after: [] });
      }
      if (b.status === "added" && b.after) {
        const f = extractFacts(blockText(b.after));
        if (f.length) out.push({ pageTitle: page.title, blockId: b.id, kind: "added", before: [], after: f.map((x) => x.raw) });
      }
    }
  return out;
}
