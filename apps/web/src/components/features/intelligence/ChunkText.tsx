import type { ReactNode } from "react";

import { segmentText, type Span } from "./segments";

interface Range {
  start: number;
  end: number;
}

/** "A | B — C | D. Footnote." → header + rows of cell ranges (offsets into the original text). */
export function parseTable(text: string): { rows: Range[][]; footnote: Range | null } {
  const rowRanges: Range[] = [];
  let start = 0;
  const sep = " — ";
  for (;;) {
    const i = text.indexOf(sep, start);
    if (i < 0) {
      rowRanges.push({ start, end: text.length });
      break;
    }
    rowRanges.push({ start, end: i });
    start = i + sep.length;
  }
  // A trailing sentence after the last cell is a footnote ("… in arrears. All prices exclude GST (18%).")
  let footnote: Range | null = null;
  const last = rowRanges[rowRanges.length - 1];
  if (last) {
    const lastText = text.slice(last.start, last.end);
    const lastPipe = lastText.lastIndexOf("|");
    const dot = lastText.indexOf(". ", lastPipe);
    if (lastPipe >= 0 && dot >= 0) {
      footnote = { start: last.start + dot + 2, end: last.end };
      last.end = last.start + dot;
    }
  }
  const rows = rowRanges.map((r) => {
    const cells: Range[] = [];
    let s = r.start;
    for (;;) {
      const i = text.indexOf("|", s);
      if (i < 0 || i >= r.end) {
        cells.push(trim(text, { start: s, end: r.end }));
        break;
      }
      cells.push(trim(text, { start: s, end: i }));
      s = i + 1;
    }
    return cells;
  });
  return { rows, footnote };
}

function trim(text: string, r: Range): Range {
  let { start, end } = r;
  while (start < end && /\s/.test(text[start]!)) start++;
  while (end > start && /\s/.test(text[end - 1]!)) end--;
  return { start, end };
}

type MarkRenderer<T> = (text: string, data: T, key: string) => ReactNode;

function renderRange<T>(text: string, range: Range, spans: Span<T>[], mark: MarkRenderer<T>, keyPrefix: string) {
  const sub = text.slice(range.start, range.end);
  // Re-base spans that overlap this range (clipped).
  const local: Span<T>[] = spans
    .filter((s) => s.end > range.start && s.start < range.end)
    .map((s) => ({ start: Math.max(0, s.start - range.start), end: Math.min(sub.length, s.end - range.start), data: s.data }));
  return segmentText(sub, local).map((seg, i) =>
    seg.data === null ? <span key={`${keyPrefix}-${i}`}>{seg.text}</span> : mark(seg.text, seg.data, `${keyPrefix}-${i}`),
  );
}

/** Renders a source chunk's text with highlight spans; pipe tables render as real tables. */
export function ChunkText<T>({
  text,
  kind,
  spans,
  mark,
}: {
  text: string;
  kind: "paragraph" | "table" | "list" | "heading";
  spans: Span<T>[];
  mark: MarkRenderer<T>;
}) {
  if (kind === "table" && text.includes("|")) {
    const { rows, footnote } = parseTable(text);
    const [head, ...body] = rows;
    return (
      <div>
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[460px] border-collapse text-left text-[13px] leading-snug">
            {head && (
              <thead>
                <tr className="border-b border-lx-line">
                  {head.map((c, i) => (
                    <th key={i} scope="col" className="py-2 pr-3 text-[10px] font-medium tracking-[0.08em] text-lx-muted uppercase">
                      {renderRange(text, c, spans, mark, `h${i}`)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {body.map((row, r) => (
                <tr key={r} className="border-b border-lx-line/70 last:border-0">
                  {row.map((c, i) => (
                    <td key={i} className="py-2 pr-3 align-top text-lx-ink/85 tabular-nums">
                      {renderRange(text, c, spans, mark, `r${r}c${i}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {footnote && (
          <p className="mt-2 text-[12px] text-lx-muted">{renderRange(text, footnote, spans, mark, "fn")}</p>
        )}
      </div>
    );
  }
  return <>{renderRange(text, { start: 0, end: text.length }, spans, mark, "p")}</>;
}
