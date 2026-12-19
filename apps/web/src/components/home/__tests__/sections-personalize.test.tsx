import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";

import { PERSPECTIVES, Personalize } from "../sections/Personalize";
import { SAMPLE_FACTS } from "../sections/parts/facts";
import { stubIntersectionObserver } from "./sections-setup";

beforeAll(stubIntersectionObserver);

describe("Personalize", () => {
  it("is a keyboard-operable tablist", async () => {
    const user = userEvent.setup();
    render(<Personalize />);
    const tabs = within(screen.getByRole("tablist", { name: /stakeholder perspective/i })).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["CEO", "CTO", "CFO", "Product", "Engineering"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("tabindex", "-1");

    await user.click(tabs[0]!);
    await user.keyboard("{ArrowRight}");
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByTestId("perspective-cto")).toBeInTheDocument();

    await user.keyboard("{End}");
    expect(tabs[4]).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(tabs[0]).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(tabs[4]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[4]!.id);
  });

  it("keeps the same source facts in every perspective", async () => {
    const user = userEvent.setup();
    render(<Personalize />);
    const tabs = screen.getAllByRole("tab");
    for (const [i, p] of PERSPECTIVES.entries()) {
      await user.click(tabs[i]!);
      const view = await screen.findByTestId(`perspective-${p.id}`);
      for (const fact of Object.values(SAMPLE_FACTS)) {
        expect(within(view).getByText(fact.value)).toBeInTheDocument();
      }
      expect(within(view).getAllByText(/same source/i)).toHaveLength(4);
    }
  });
});
