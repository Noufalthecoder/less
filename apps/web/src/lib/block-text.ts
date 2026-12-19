import type { Block, Page } from "./types";

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Plain-text rendering of a block, used as grounding context for chat. */
export function blockPlainText(block: Block): string {
  switch (block.type) {
    case "heading":
      return block.content.text;
    case "text":
      return stripHtml(block.content.html);
    case "list":
      return block.content.items.map((i) => `- ${stripHtml(i)}`).join("\n");
    case "table": {
      const { columns, rows, caption } = block.content;
      const lines = [columns.join(" | "), ...rows.map((r) => r.join(" | "))];
      return [caption, ...lines].filter(Boolean).join("\n");
    }
    case "image":
      return [block.content.alt, block.content.caption].filter(Boolean).join(". ");
    case "callout":
      return `${block.content.title}: ${stripHtml(block.content.body)}`;
    case "metric": {
      const { label, value, unit, note } = block.content;
      return `${label}: ${value}${unit ? ` ${unit}` : ""}${note ? ` (${note})` : ""}`;
    }
    case "chart":
      return `${block.content.title}: ${block.content.data.map((d) => `${d.label} ${d.value}`).join(", ")}`;
  }
}

export function pagePlainText(page: Page): string {
  return [page.title, ...page.blocks.map(blockPlainText)].filter(Boolean).join("\n");
}
