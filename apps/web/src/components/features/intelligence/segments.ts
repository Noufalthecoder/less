import { extractFacts, type FactKind } from "./numberCheck";

export interface Span<T = string> {
  start: number;
  end: number;
  data: T;
}

export interface Segment<T = string> {
  text: string;
  data: T | null;
}

/** Split text into plain / highlighted segments. Overlapping spans: the earlier one wins. */
export function segmentText<T>(text: string, spans: Span<T>[]): Segment<T>[] {
  const sorted = [...spans].filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
  const out: Segment<T>[] = [];
  let cursor = 0;
  for (const s of sorted) {
    if (s.start < cursor) continue;
    if (s.start > cursor) out.push({ text: text.slice(cursor, s.start), data: null });
    out.push({ text: text.slice(s.start, s.end), data: s.data });
    cursor = s.end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), data: null });
  return out;
}

/** Locate excerpts (exact substrings) in a passage. Missing excerpts are skipped. */
export function excerptSpans<T>(text: string, items: { excerpt: string; data: T }[]): Span<T>[] {
  const spans: Span<T>[] = [];
  for (const it of items) {
    const i = text.indexOf(it.excerpt);
    if (i >= 0 && it.excerpt) spans.push({ start: i, end: i + it.excerpt.length, data: it.data });
  }
  return spans;
}

/** Spans for critical facts (money, dates, percentages, durations) — used to highlight exact numbers. */
export function factSpans(text: string, kinds: FactKind[] = ["money", "date", "percent", "duration"]): Span<FactKind>[] {
  return extractFacts(text)
    .filter((f) => kinds.includes(f.kind))
    .map((f) => ({ start: f.index, end: f.index + f.raw.length, data: f.kind }));
}
