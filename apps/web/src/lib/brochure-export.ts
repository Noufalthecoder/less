import type { Block, BrochureTheme, Page } from "@/lib/types";

/**
 * Turns a brochure version into one self-contained HTML file: no scripts, no external requests, readable offline,
 * with print styles so "Print → Save as PDF" gives a clean PDF.
 */

export interface BrochureExport {
  title: string;
  version: number;
  theme: BrochureTheme;
  pages: Page[];
  /** Who the brochure is written for, e.g. "CEO". */
  audience?: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Rich text comes from the editor; keep its formatting but drop anything active. */
export function cleanHtml(html: string): string {
  return html
    .replace(/<\s*(script|style|iframe|object|embed|noscript)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*\/?\s*(script|style|iframe|object|embed|noscript|link|meta|base)\b[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"');
}

const safeColor = (c: string) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : "#1f2a24");
const safeFont = (f: string) => f.replace(/[^\w\s-]/g, "").trim() || "system-ui";

function chart(b: Extract<Block, { type: "chart" }>): string {
  const { title, data } = b.content;
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  const rows = data
    .map(
      (d) =>
        `<div class="bar"><span class="bar-label">${esc(d.label)}</span><span class="bar-track"><span class="bar-fill" style="width:${((Math.abs(d.value) / max) * 100).toFixed(1)}%"></span></span><span class="bar-value">${esc(String(d.value))}</span></div>`,
    )
    .join("");
  return `<figure class="chart"><figcaption>${esc(title)}</figcaption>${rows}</figure>`;
}

export function blockToHtml(b: Block): string {
  switch (b.type) {
    case "heading": {
      const l = Math.min(6, b.content.level + 2); // page titles are h2, so block headings start at h3
      return `<h${l}>${esc(b.content.text)}</h${l}>`;
    }
    case "text":
      return `<div class="text">${cleanHtml(b.content.html)}</div>`;
    case "list": {
      const t = b.content.ordered ? "ol" : "ul";
      return `<${t}>${b.content.items.map((i) => `<li>${esc(i)}</li>`).join("")}</${t}>`;
    }
    case "table": {
      const { columns, rows, caption } = b.content;
      return `<table>${caption ? `<caption>${esc(caption)}</caption>` : ""}<thead><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>`;
    }
    case "image": {
      const { url, alt, caption } = b.content;
      const src = /^(https?:|data:image\/)/i.test(url) ? url : "";
      return `<figure>${src ? `<img src="${esc(src)}" alt="${esc(alt)}">` : `<div class="img-missing">${esc(alt)}</div>`}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>`;
    }
    case "callout":
      return `<aside class="callout ${b.content.tone}"><strong>${esc(b.content.title)}</strong><p>${esc(b.content.body)}</p></aside>`;
    case "metric": {
      const { label, value, unit, note } = b.content;
      return `<div class="metric"><span class="metric-label">${esc(label)}</span><span class="metric-value">${esc(value)}${unit ? ` <small>${esc(unit)}</small>` : ""}</span>${note ? `<span class="metric-note">${esc(note)}</span>` : ""}</div>`;
    }
    case "chart":
      return chart(b);
  }
}

export function brochureToHtml(x: BrochureExport): string {
  const primary = safeColor(x.theme.primary);
  const font = safeFont(x.theme.font);
  const pages = [...x.pages].sort((a, b) => a.order - b.order);
  const toc = pages.map((p, i) => `<li><a href="#p${i + 1}">${esc(p.title)}</a></li>`).join("");
  const body = pages
    .map((p, i) => `<section class="page" id="p${i + 1}"><p class="page-no">${String(i + 1).padStart(2, "0")}</p><h2>${esc(p.title)}</h2>${p.blocks.map(blockToHtml).join("\n")}</section>`)
    .join("\n");
  const sub = [x.audience && `For ${x.audience}`, `Version ${x.version}`].filter(Boolean).join(" · ");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(x.title)}</title>
<style>
:root { --primary: ${primary}; --ink: #1d1f1c; --muted: #676a63; --line: #e3e1d9; --soft: #f6f5f0; }
* { box-sizing: border-box; }
body { margin: 0; background: #fff; color: var(--ink); font: 16px/1.6 "${font}", system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 760px; margin: 0 auto; padding: 56px 24px 80px; }
header { border-bottom: 2px solid var(--primary); padding-bottom: 24px; margin-bottom: 8px; }
header h1 { margin: 0; font-size: 2.2rem; line-height: 1.1; letter-spacing: -0.02em; }
header p { margin: 8px 0 0; color: var(--muted); font-size: 0.9rem; }
nav ol { margin: 20px 0 0; padding-left: 1.2rem; color: var(--muted); font-size: 0.92rem; }
nav a { color: inherit; }
.page { padding-top: 40px; }
.page-no { margin: 0; color: var(--primary); font: 600 0.75rem/1 ui-monospace, monospace; letter-spacing: 0.12em; }
h2 { margin: 6px 0 16px; font-size: 1.6rem; line-height: 1.2; letter-spacing: -0.01em; }
h3 { margin: 24px 0 8px; font-size: 1.2rem; } h4, h5 { margin: 20px 0 6px; font-size: 1.05rem; }
.text p { margin: 0 0 12px; }
ul, ol { padding-left: 1.3rem; } li { margin: 4px 0; }
table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 0.92rem; }
caption { text-align: left; color: var(--muted); font-size: 0.85rem; padding-bottom: 6px; }
th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { background: var(--soft); font-weight: 600; }
figure { margin: 20px 0; } figure img { max-width: 100%; border-radius: 8px; }
figcaption { color: var(--muted); font-size: 0.85rem; margin-top: 6px; }
.img-missing { padding: 32px; text-align: center; background: var(--soft); color: var(--muted); border-radius: 8px; }
.callout { margin: 16px 0; padding: 14px 16px; border-left: 3px solid var(--primary); background: var(--soft); border-radius: 0 8px 8px 0; }
.callout.warning { border-color: #c98a1a; } .callout.success { border-color: #2f8a57; }
.callout p { margin: 4px 0 0; }
.metric { display: inline-flex; flex-direction: column; min-width: 180px; margin: 8px 12px 8px 0; padding: 14px 16px; border: 1px solid var(--line); border-radius: 10px; vertical-align: top; }
.metric-label { color: var(--muted); font-size: 0.8rem; } .metric-value { font-size: 1.6rem; font-weight: 600; }
.metric-note { color: var(--muted); font-size: 0.8rem; }
.chart figcaption { color: var(--ink); font-weight: 600; margin: 0 0 8px; }
.bar { display: grid; grid-template-columns: 9rem 1fr 4rem; gap: 10px; align-items: center; font-size: 0.85rem; margin: 6px 0; }
.bar-track { height: 10px; background: var(--soft); border-radius: 5px; overflow: hidden; }
.bar-fill { display: block; height: 100%; background: var(--primary); }
.bar-value { text-align: right; color: var(--muted); }
footer { margin-top: 56px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.8rem; }
@media print {
  main { padding: 0; max-width: none; } nav { display: none; }
  .page { break-before: page; padding-top: 0; } .page:first-of-type { break-before: auto; padding-top: 24px; }
  table, figure, .callout, .metric { break-inside: avoid; }
  a { color: inherit; text-decoration: none; }
}
</style>
</head>
<body>
<main>
<header><h1>${esc(x.title)}</h1><p>${esc(sub)}</p></header>
<nav aria-label="Contents"><ol>${toc}</ol></nav>
${body}
<footer>Exported from LESS. · ${esc(x.title)} · v${x.version}</footer>
</main>
</body>
</html>
`;
}

/** A file name such as "northwind-proposal-ceo-v2.html". */
export function brochureFileName(x: Pick<BrochureExport, "title" | "version" | "audience">): string {
  const slug = [x.title, x.audience]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 80);
  return `${slug || "brochure"}-v${x.version}.html`;
}

/** Save the brochure as an HTML file in the browser. */
export function downloadBrochure(x: BrochureExport): void {
  const blob = new Blob([brochureToHtml(x)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = brochureFileName(x);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
