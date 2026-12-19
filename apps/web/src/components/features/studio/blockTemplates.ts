import type { Block, BlockType, Page } from "@/lib/types";

const rid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const ADDABLE_BLOCKS: { type: BlockType; label: string }[] = [
  { type: "heading", label: "Heading" },
  { type: "text", label: "Paragraph" },
  { type: "list", label: "List" },
  { type: "callout", label: "Callout" },
  { type: "metric", label: "Metric" },
  { type: "table", label: "Table" },
  { type: "chart", label: "Chart" },
];

/** A new, unsupported (no evidence yet) block of the given type. */
export function newBlock(type: BlockType): Block {
  const base = { id: rid("blk_new"), source_chunk_ids: [] as string[], locked: false };
  switch (type) {
    case "heading":
      return { ...base, type, content: { text: "New section", level: 2 } };
    case "text":
      return { ...base, type, content: { html: "<p>Write a short, specific paragraph. Link it to a source passage in Evidence.</p>" } };
    case "list":
      return { ...base, type, content: { items: ["First point", "Second point", "Third point"], ordered: false } };
    case "callout":
      return { ...base, type, content: { tone: "info", title: "Note for readers", body: "Add a short clarification." } };
    case "metric":
      return { ...base, type, content: { label: "Metric", value: "—", note: "Source:" } };
    case "table":
      return { ...base, type, content: { columns: ["Item", "Detail"], rows: [["", ""], ["", ""]] } };
    case "chart":
      return { ...base, type, content: { kind: "bar", title: "New chart", data: [{ label: "A", value: 1 }, { label: "B", value: 2 }] } };
    case "image":
      return { ...base, type, content: { url: "", alt: "Describe the image" } };
  }
}

export function duplicateBlock(b: Block): Block {
  return { ...structuredClone(b), id: rid(b.id.replace(/_copy_.*$/, "") + "_copy"), locked: false };
}

export function newPage(order: number): Page {
  return {
    id: rid("pg_new"),
    title: "Untitled page",
    order,
    role_tags: [],
    blocks: [newBlock("heading"), newBlock("text")].map((b, i) => (i === 0 && b.type === "heading" ? { ...b, content: { ...b.content, level: 1 as const } } : b)),
  };
}

export function duplicatePage(p: Page): Page {
  return {
    ...structuredClone(p),
    id: rid(p.id + "_copy"),
    title: `${p.title} (copy)`,
    blocks: p.blocks.map((b) => ({ ...structuredClone(b), id: rid(b.id + "_c"), locked: false })),
  };
}
