import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { demoBrochure } from "@/lib/fixtures/demo-brochure";
import { BrochureRenderer } from "./BrochureRenderer";

describe("BrochureRenderer", () => {
  const page = demoBrochure.pages[1]!;

  it("renders every block of the page with data-block-id", () => {
    const { container } = render(<BrochureRenderer brochure={demoBrochure} page={page} />);
    for (const b of page.blocks) {
      expect(container.querySelector(`[data-block-id="${b.id}"]`)).not.toBeNull();
    }
  });

  it("shows 'Ask about this' after selecting a block and reports the target", () => {
    const onAsk = vi.fn();
    render(<BrochureRenderer brochure={demoBrochure} page={page} onAsk={onAsk} />);
    fireEvent.click(screen.getByRole("group", { name: /^Table:/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ask about this block" }));
    expect(onAsk).toHaveBeenCalledWith(expect.objectContaining({ pageId: page.id, block: page.blocks[1] }));
    expect(screen.queryByRole("button", { name: /Ask about this/ })).toBeNull();
  });
});
