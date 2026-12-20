import { htmlToText } from "@/lib/sanitize";
import type { Block } from "@/lib/types";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text paragraphs -> the `<p>` html text blocks store. */
export const textToHtml = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");

/** Editable plain text for a block, or null when the block isn't text-editable here. */
export function editableText(block: Block): string | null {
  switch (block.type) {
    case "heading":
      return block.content.text;
    case "text":
      return htmlToText(block.content.html);
    case "list":
      return block.content.items.map((i) => htmlToText(i)).join("\n");
    case "callout":
      return htmlToText(block.content.body);
    case "metric":
      return block.content.value;
    default:
      return null;
  }
}

/** Write edited plain text back into a copy of the block. */
export function withText(block: Block, text: string): Block {
  switch (block.type) {
    case "heading":
      return { ...block, content: { ...block.content, text: text.trim() } };
    case "text":
      return { ...block, content: { html: textToHtml(text) } };
    case "list":
      return {
        ...block,
        content: {
          ...block.content,
          items: text
            .split("\n")
            .map((l) => l.replace(/^\s*[-*•]\s*/, "").trim())
            .filter(Boolean)
            .map(escapeHtml),
        },
      };
    case "callout":
      return { ...block, content: { ...block.content, body: escapeHtml(text.trim()) } };
    case "metric":
      return { ...block, content: { ...block.content, value: text.trim() } };
    default:
      return block;
  }
}

export const BLOCK_LABEL: Record<Block["type"], string> = {
  heading: "Heading",
  text: "Text",
  list: "List",
  table: "Table",
  image: "Image",
  callout: "Callout",
  metric: "Metric",
  chart: "Chart",
};
