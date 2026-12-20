import { describe, expect, it } from "vitest";

import type { Block, Page } from "@/lib/types";

import { blockToHtml, brochureFileName, brochureToHtml, cleanHtml } from "./brochure-export";

const block = <T extends Block["type"]>(type: T, content: Extract<Block, { type: T }>["content"]) =>
  ({ id: `${type}-1`, type, content, source_chunk_ids: [], locked: false }) as Block;

const pages: Page[] = [
  { id: "b", title: "Second", order: 2, role_tags: [], blocks: [block("list", { items: ["One", "Two"], ordered: true })] },
  {
    id: "a",
    title: "First <page>",
    order: 1,
    role_tags: [],
    blocks: [
      block("heading", { text: "Why now", level: 1 }),
      block("text", { html: '<p>Hello <b>there</b><script>alert(1)</script></p><a href="javascript:x" onclick="y()">x</a>' }),
      block("table", { columns: ["Plan", "Price"], rows: [["Pro", "₹999"]], caption: "Plans" }),
      block("callout", { tone: "warning", title: "Note", body: "Read this" }),
      block("metric", { label: "ROI", value: "31", unit: "%", note: "Year one" }),
      block("chart", { kind: "bar", title: "Spend", data: [{ label: "A", value: 2 }, { label: "B", value: 4 }] }),
      block("image", { url: "javascript:alert(1)", alt: "Diagram" }),
    ],
  },
];

describe("brochure export", () => {
  const html = brochureToHtml({ title: "Northwind & Co", version: 2, theme: { primary: "#657765", font: "Inter" }, pages, audience: "CEO" });

  it("writes a standalone document with pages in order and escaped text", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<title>Northwind &amp; Co</title>");
    expect(html).toContain("For CEO · Version 2");
    expect(html.indexOf("First &lt;page&gt;")).toBeLessThan(html.indexOf("Second"));
    expect(html).not.toMatch(/<script/i);
  });

  it("renders every block type", () => {
    expect(html).toContain("<h3>Why now</h3>");
    expect(html).toContain("<ol><li>One</li><li>Two</li></ol>");
    expect(html).toContain("<caption>Plans</caption>");
    expect(html).toContain('class="callout warning"');
    expect(html).toContain("31 <small>%</small>");
    expect(html).toContain('style="width:100.0%"');
    expect(html).toContain('<div class="img-missing">Diagram</div>');
  });

  it("strips active content from rich text", () => {
    const out = cleanHtml('<p onclick="x()">Hi</p><script>bad()</script><a href="javascript:void(0)">l</a>');
    expect(out).toBe('<p>Hi</p><a href="#">l</a>');
    expect(blockToHtml(block("text", { html: "<iframe src=x></iframe><p>ok</p>" }))).toBe('<div class="text"><p>ok</p></div>');
  });

  it("names the file after the brochure, audience and version", () => {
    expect(brochureFileName({ title: "Northwind & Co: Proposal", audience: "CEO", version: 3 })).toBe("northwind-co-proposal-ceo-v3.html");
    expect(brochureFileName({ title: "!!!", version: 1 })).toBe("brochure-v1.html");
  });
});
