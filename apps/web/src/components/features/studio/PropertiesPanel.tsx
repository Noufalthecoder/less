"use client";

import { Lock, LockOpen, Minus, Plus } from "lucide-react";
import * as React from "react";
import { BLOCK_TYPE_LABEL } from "@/components/brochure/blocks";
import type { Block, CalloutTone, ChartKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Btn, SectionLabel } from "./ui";

const field =
  "w-full rounded-md border border-lx-line bg-white px-2.5 text-[13px] text-lx-ink placeholder:text-lx-muted/70 focus-visible:border-[#a6d4e5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/25 disabled:bg-lx-canvas disabled:text-lx-muted";

function Field({ label, children, id }: { label: string; children: React.ReactNode; id: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[12px] font-medium text-lx-ink">
        {label}
      </label>
      {children}
    </div>
  );
}

export function PropertiesPanel({
  block,
  editable,
  lockReason,
  pageTitle,
  onChange,
  onRequestUnlock,
  onRelock,
  onLock,
}: {
  block: Block;
  editable: boolean;
  lockReason?: string;
  pageTitle: string;
  onChange: (b: Block, coalesceKey: string) => void;
  onRequestUnlock: () => void;
  /** Re-lock a block the author unlocked this session. */
  onRelock: () => void;
  /** Lock an unlocked block (author marks content as approved). */
  onLock: () => void;
}) {
  const id = (k: string) => `prop-${block.id}-${k}`;
  const set = <B extends Block>(b: B, k: string) => onChange(b, `${block.id}:${k}`);
  const dis = !editable;

  let body: React.ReactNode = null;
  switch (block.type) {
    case "heading":
      body = (
        <>
          <Field label="Text" id={id("text")}>
            <textarea
              id={id("text")}
              rows={2}
              disabled={dis}
              value={block.content.text}
              onChange={(e) => set({ ...block, content: { ...block.content, text: e.target.value } }, "text")}
              className={cn(field, "resize-none py-1.5")}
            />
          </Field>
          <Field label="Level" id={id("level")}>
            <select
              id={id("level")}
              disabled={dis}
              value={block.content.level}
              onChange={(e) => set({ ...block, content: { ...block.content, level: Number(e.target.value) as 1 | 2 | 3 } }, "level")}
              className={cn(field, "h-8")}
            >
              <option value={1}>Title (H1)</option>
              <option value={2}>Section (H2)</option>
              <option value={3}>Sub-section (H3)</option>
            </select>
          </Field>
        </>
      );
      break;
    case "text":
      body = <p className="text-[12.5px] leading-5 text-lx-muted">{editable ? "Edit this paragraph inline on the canvas." : "Locked — unlock to edit inline."}</p>;
      break;
    case "list":
      body = (
        <>
          <Field label="Items (one per line)" id={id("items")}>
            <textarea
              id={id("items")}
              rows={Math.min(8, block.content.items.length + 1)}
              disabled={dis}
              value={block.content.items.join("\n")}
              onChange={(e) => set({ ...block, content: { ...block.content, items: e.target.value.split("\n") } }, "items")}
              className={cn(field, "resize-y py-1.5 leading-5")}
            />
          </Field>
          <label className="flex items-center gap-2 text-[12.5px] text-lx-ink">
            <input
              type="checkbox"
              disabled={dis}
              checked={block.content.ordered}
              onChange={(e) => set({ ...block, content: { ...block.content, ordered: e.target.checked } }, "ordered")}
              className="size-3.5 accent-[#151823]"
            />
            Numbered list
          </label>
        </>
      );
      break;
    case "callout":
      body = (
        <>
          <Field label="Tone" id={id("tone")}>
            <select
              id={id("tone")}
              disabled={dis}
              value={block.content.tone}
              onChange={(e) => set({ ...block, content: { ...block.content, tone: e.target.value as CalloutTone } }, "tone")}
              className={cn(field, "h-8")}
            >
              <option value="info">Note</option>
              <option value="success">Positive</option>
              <option value="warning">Caution</option>
            </select>
          </Field>
          <Field label="Title" id={id("title")}>
            <input
              id={id("title")}
              disabled={dis}
              value={block.content.title}
              onChange={(e) => set({ ...block, content: { ...block.content, title: e.target.value } }, "title")}
              className={cn(field, "h-8")}
            />
          </Field>
          <Field label="Body" id={id("body")}>
            <textarea
              id={id("body")}
              rows={4}
              disabled={dis}
              value={block.content.body}
              onChange={(e) => set({ ...block, content: { ...block.content, body: e.target.value } }, "body")}
              className={cn(field, "resize-y py-1.5 leading-5")}
            />
          </Field>
        </>
      );
      break;
    case "metric":
      body = (
        <>
          {(["label", "value", "unit", "note"] as const).map((k) => (
            <Field key={k} label={k[0]!.toUpperCase() + k.slice(1)} id={id(k)}>
              <input
                id={id(k)}
                disabled={dis}
                value={block.content[k] ?? ""}
                onChange={(e) => set({ ...block, content: { ...block.content, [k]: e.target.value } }, k)}
                className={cn(field, "h-8", k === "value" && "tabular-nums")}
              />
            </Field>
          ))}
        </>
      );
      break;
    case "table": {
      const { columns, rows } = block.content;
      const setCell = (r: number, c: number, v: string) =>
        set({ ...block, content: { ...block.content, rows: rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) } }, `cell-${r}-${c}`);
      body = (
        <>
          <Field label="Caption" id={id("caption")}>
            <input
              id={id("caption")}
              disabled={dis}
              value={block.content.caption ?? ""}
              onChange={(e) => set({ ...block, content: { ...block.content, caption: e.target.value } }, "caption")}
              className={cn(field, "h-8")}
            />
          </Field>
          <div className="space-y-1">
            <SectionLabel>Cells</SectionLabel>
            <div className="overflow-x-auto rounded-md border border-lx-line">
              <table className="w-full border-collapse text-[12px]">
                <thead className="bg-lx-canvas">
                  <tr>
                    {columns.map((c, j) => (
                      <th key={j} className="border-b border-lx-line p-0">
                        <input
                          aria-label={`Column ${j + 1} header`}
                          disabled={dis}
                          value={c}
                          onChange={(e) =>
                            set({ ...block, content: { ...block.content, columns: columns.map((x, k) => (k === j ? e.target.value : x)) } }, `col-${j}`)
                          }
                          className="w-full min-w-24 bg-transparent px-2 py-1.5 font-semibold focus-visible:bg-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lx-accent-ink/30"
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, r) => (
                    <tr key={r} className="border-t border-lx-line first:border-t-0">
                      {row.map((cell, c) => (
                        <td key={c} className="p-0 align-top">
                          <input
                            aria-label={`Row ${r + 1}, ${columns[c] ?? `column ${c + 1}`}`}
                            disabled={dis}
                            value={cell}
                            onChange={(e) => setCell(r, c, e.target.value)}
                            className="w-full min-w-24 bg-transparent px-2 py-1.5 tabular-nums focus-visible:bg-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lx-accent-ink/30"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex gap-1.5 pt-1">
              <Btn
                size="sm"
                variant="outline"
                disabled={dis}
                onClick={() => set({ ...block, content: { ...block.content, rows: [...rows, columns.map(() => "")] } }, "add-row")}
              >
                <Plus aria-hidden /> Row
              </Btn>
              <Btn
                size="sm"
                variant="outline"
                disabled={dis || rows.length <= 1}
                onClick={() => set({ ...block, content: { ...block.content, rows: rows.slice(0, -1) } }, "del-row")}
              >
                <Minus aria-hidden /> Row
              </Btn>
            </div>
          </div>
        </>
      );
      break;
    }
    case "chart":
      body = (
        <>
          <Field label="Title" id={id("title")}>
            <input
              id={id("title")}
              disabled={dis}
              value={block.content.title}
              onChange={(e) => set({ ...block, content: { ...block.content, title: e.target.value } }, "title")}
              className={cn(field, "h-8")}
            />
          </Field>
          <Field label="Chart type" id={id("kind")}>
            <select
              id={id("kind")}
              disabled={dis}
              value={block.content.kind}
              onChange={(e) => set({ ...block, content: { ...block.content, kind: e.target.value as ChartKind } }, "kind")}
              className={cn(field, "h-8")}
            >
              <option value="bar">Bar</option>
              <option value="line">Line</option>
              <option value="pie">Pie</option>
              <option value="donut">Donut (share of total)</option>
              <option value="progress">Progress</option>
              <option value="compare">Before / after</option>
              <option value="timeline">Timeline</option>
              <option value="funnel">Funnel</option>
              <option value="steps">Steps</option>
            </select>
          </Field>
          <div className="space-y-1.5">
            <SectionLabel>Data</SectionLabel>
            {block.content.data.map((d, i) => (
              <div key={i} className="flex gap-1.5">
                <input
                  aria-label={`Label ${i + 1}`}
                  disabled={dis}
                  value={d.label}
                  onChange={(e) =>
                    set({ ...block, content: { ...block.content, data: block.content.data.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) } }, `d-l-${i}`)
                  }
                  className={cn(field, "h-8 flex-1")}
                />
                <input
                  aria-label={`Value ${i + 1}`}
                  type="number"
                  step="any"
                  disabled={dis}
                  value={d.value}
                  onChange={(e) =>
                    set(
                      { ...block, content: { ...block.content, data: block.content.data.map((x, k) => (k === i ? { ...x, value: Number(e.target.value) } : x)) } },
                      `d-v-${i}`,
                    )
                  }
                  className={cn(field, "h-8 w-24 tabular-nums")}
                />
              </div>
            ))}
          </div>
        </>
      );
      break;
    case "image":
      body = (
        <>
          {(["url", "alt", "caption"] as const).map((k) => (
            <Field key={k} label={k === "url" ? "Image URL" : k === "alt" ? "Alt text" : "Caption"} id={id(k)}>
              <input
                id={id(k)}
                disabled={dis}
                value={block.content[k] ?? ""}
                onChange={(e) => set({ ...block, content: { ...block.content, [k]: e.target.value } }, k)}
                className={cn(field, "h-8")}
              />
            </Field>
          ))}
        </>
      );
      break;
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold text-lx-ink">{BLOCK_TYPE_LABEL[block.type]}</h2>
          <p className="truncate text-[12px] text-lx-muted">
            {pageTitle} · <span className="font-mono text-[11px]">{block.id}</span>
          </p>
        </div>
      </div>

      <div
        className={cn(
          "flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-[12.5px] leading-5",
          block.locked && !editable && "border-amber-200 bg-amber-50 text-amber-900",
          block.locked && editable && "border-lx-line bg-lx-cream/50 text-lx-ink",
          !block.locked && "border-lx-line bg-white text-lx-ink",
        )}
      >
        {block.locked && !editable ? <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <LockOpen className="mt-0.5 size-3.5 shrink-0 text-lx-muted" aria-hidden />}
        <div className="min-w-0 flex-1">
          {block.locked && !editable && (
            <>
              <p className="font-medium">Locked · {lockReason}</p>
              <Btn size="sm" variant="outline" className="mt-2" onClick={onRequestUnlock}>
                Unlock (author)…
              </Btn>
            </>
          )}
          {block.locked && editable && (
            <>
              <p className="font-medium">Unlocked by you for this session</p>
              <p className="text-lx-muted">{lockReason}. Changes will need approval before publishing.</p>
              <Btn size="sm" variant="outline" className="mt-2" onClick={onRelock}>
                <Lock aria-hidden /> Re-lock
              </Btn>
            </>
          )}
          {!block.locked && (
            <>
              <p className="font-medium">Editable</p>
              <p className="text-lx-muted">Lock pricing, dates, terms and commitments once approved.</p>
              <Btn size="sm" variant="outline" className="mt-2" onClick={onLock}>
                <Lock aria-hidden /> Lock block
              </Btn>
            </>
          )}
        </div>
      </div>

      <div className="space-y-3">{body}</div>
    </div>
  );
}
