import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Block, BlockContentMap, BlockType } from "@/lib/types";
import { BlockRenderer } from "./BlockRenderer";

function block<T extends BlockType>(type: T, content: BlockContentMap[T], extra: Partial<Block> = {}): Block {
  return { id: `blk_${type}`, type, content, source_chunk_ids: ["c1"], locked: false, ...extra } as Block;
}

describe("BlockRenderer", () => {
  it("renders a heading at the requested level", () => {
    const { container } = render(<BlockRenderer block={block("heading", { text: "Pricing", level: 2 })} />);
    expect(screen.getByRole("heading", { level: 2, name: "Pricing" })).toBeInTheDocument();
    expect(container.querySelector('[data-block-id="blk_heading"]')).not.toBeNull();
  });

  it("renders text HTML and strips unsafe markup", () => {
    const html = '<p>Total is <strong>₹32,10,000</strong><script>alert(1)</script><img src=x onerror="alert(1)"></p><a href="javascript:alert(1)">x</a>';
    const { container } = render(<BlockRenderer block={block("text", { html })} />);
    expect(screen.getByText("₹32,10,000").tagName).toBe("STRONG");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")?.getAttribute("href")).toBeNull();
  });

  it("renders ordered and unordered lists", () => {
    const { rerender } = render(<BlockRenderer block={block("list", { items: ["One", "Two"], ordered: true })} />);
    const ol = screen.getByRole("list");
    expect(ol.tagName).toBe("OL");
    expect(within(ol).getAllByRole("listitem")).toHaveLength(2);
    rerender(<BlockRenderer block={block("list", { items: ["A"], ordered: false })} />);
    expect(screen.getByRole("list").tagName).toBe("UL");
  });

  it("renders a table with columns, rows and caption", () => {
    render(
      <BlockRenderer
        block={block("table", {
          columns: ["Item", "Price"],
          rows: [
            ["Subscription", "₹24,00,000"],
            ["Implementation", "₹4,50,000"],
          ],
          caption: "Excl. GST",
        })}
      />,
    );
    const table = screen.getByRole("table", { name: "Excl. GST" });
    expect(within(table).getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Item", "Price"]);
    expect(within(table).getByText("₹4,50,000")).toBeInTheDocument();
  });

  it("renders an image with alt text and caption", () => {
    render(<BlockRenderer block={block("image", { url: "/x.png", alt: "Dashboard", caption: "Illustrative" })} />);
    expect(screen.getByRole("img", { name: "Dashboard" })).toHaveAttribute("src", "/x.png");
    expect(screen.getByText("Illustrative")).toBeInTheDocument();
  });

  it.each(["info", "warning", "success"] as const)("renders a %s callout", (tone) => {
    render(<BlockRenderer block={block("callout", { tone, title: "Heads up", body: "Body text" })} />);
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("Heads up");
    expect(note).toHaveTextContent("Body text");
  });

  it("renders a metric with unit and note", () => {
    render(<BlockRenderer block={block("metric", { label: "Savings", value: "₹1.8", unit: "Cr", note: "Pilot" })} />);
    expect(screen.getByText("Savings")).toBeInTheDocument();
    expect(screen.getByText("₹1.8")).toBeInTheDocument();
    expect(screen.getByText("Cr")).toBeInTheDocument();
    expect(screen.getByText("Pilot")).toBeInTheDocument();
  });

  it.each(["bar", "line", "pie"] as const)("renders a %s chart with an accessible summary", async (kind) => {
    render(
      <BlockRenderer
        block={block("chart", {
          kind,
          title: "Year-1 cost",
          data: [
            { label: "Subscription", value: 24 },
            { label: "Implementation", value: 4.5 },
          ],
        })}
      />,
    );
    expect(await screen.findByText("Year-1 cost")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: new RegExp(`^${kind} chart: Year-1 cost`) })).toHaveAccessibleName(
      /Subscription: 24; Implementation: 4\.5/,
    );
  });

  it("is focusable and selectable by click and keyboard when onSelect is given", () => {
    const onSelect = vi.fn();
    const b = block("metric", { label: "Payback", value: "7", unit: "months" });
    render(<BlockRenderer block={b} onSelect={onSelect} />);
    const el = screen.getByRole("group", { name: /Metric: Payback/ });
    expect(el).toHaveAttribute("tabindex", "0");
    expect(el).toHaveAttribute("data-block-id", "blk_metric");
    fireEvent.click(el);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0].block).toBe(b);
    fireEvent.keyDown(el, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("shows a lock badge for locked blocks in edit mode only", () => {
    const b = block("heading", { text: "Terms", level: 3 }, { locked: true });
    const { rerender } = render(<BlockRenderer block={b} mode="edit" />);
    expect(screen.getByLabelText("Locked block")).toBeInTheDocument();
    rerender(<BlockRenderer block={b} mode="read" />);
    expect(screen.queryByLabelText("Locked block")).toBeNull();
  });
});
