/**
 * Locked-block guard (blueprint §8.4): pricing, dates, legal terms and commitments can be locked.
 * A locked block can't be edited, deleted or AI-rewritten until the author explicitly unlocks it.
 */
import { blockPlainText } from "@/lib/block-text";
import type { Block } from "@/lib/types";

export interface LockInfo {
  locked: boolean;
  /** Why the block is locked, shown next to the lock. */
  reason: string;
  /** Who approved the locked content. */
  owner: string;
}

const PRICING_RE = /₹|INR|\bprice|pricing|licen[cs]e|per (?:agent|seat|month|year)|one-time|GST/i;
const TERMS_RE = /\bterms?\b|valid until|validity|liabilit|indemn|termination|renewal|payment|SLA|uptime|warrant/i;
const DATE_RE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s\d{4}\b|\bgo-live\b|\bkick-?off\b/i;

/** Derive a human reason for a lock from the block's content. */
export function lockInfo(block: Block, overrides?: Record<string, string>): LockInfo {
  if (!block.locked) return { locked: false, reason: "", owner: "" };
  const custom = overrides?.[block.id];
  if (custom) return { locked: true, reason: custom, owner: "Author" };
  const text = blockPlainText(block);
  if (PRICING_RE.test(text) || block.type === "table")
    return { locked: true, reason: "Pricing — values approved by Finance", owner: "Finance" };
  if (TERMS_RE.test(text)) return { locked: true, reason: "Commercial terms — approved by Legal", owner: "Legal" };
  if (DATE_RE.test(text)) return { locked: true, reason: "Committed dates — approved by Delivery", owner: "Delivery" };
  return { locked: true, reason: "Approved content", owner: "Author" };
}

/** True when the block may be changed: it is unlocked, or the author explicitly unlocked it this session. */
export function canEditBlock(block: Block, authorUnlocked: ReadonlySet<string>): boolean {
  return !block.locked || authorUnlocked.has(block.id);
}

export type GuardResult = { ok: true; blocks: Block[] } | { ok: false; blocks: Block[]; blockedIds: string[] };

/**
 * Apply a proposed block list, rejecting any change to (or removal of) a locked block that the author
 * hasn't unlocked. Rejected blocks keep their previous content; reorders are always allowed.
 */
export function guardBlockChanges(prev: Block[], next: Block[], authorUnlocked: ReadonlySet<string>): GuardResult {
  const prevById = new Map(prev.map((b) => [b.id, b]));
  const nextIds = new Set(next.map((b) => b.id));
  const blockedIds: string[] = [];
  const out = next.map((b) => {
    const old = prevById.get(b.id);
    if (!old || canEditBlock(old, authorUnlocked)) return b;
    const same = JSON.stringify(old.content) === JSON.stringify(b.content) && old.type === b.type && b.locked;
    if (same) return b;
    blockedIds.push(b.id);
    return old;
  });
  // Removed locked blocks are restored in their original position.
  prev.forEach((old, idx) => {
    if (nextIds.has(old.id) || canEditBlock(old, authorUnlocked)) return;
    blockedIds.push(old.id);
    out.splice(Math.min(idx, out.length), 0, old);
  });
  return blockedIds.length ? { ok: false, blocks: out, blockedIds } : { ok: true, blocks: out };
}
