import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Tabs } from "./Tabs";

const items = [
  { id: "ceo", label: "CEO", panel: <p>CEO panel</p> },
  { id: "pm", label: "PM", panel: <p>PM panel</p> },
  { id: "dev", label: "Developer", panel: <p>Dev panel</p> },
];

describe("Tabs", () => {
  it("renders an accessible tablist with one selected tab", () => {
    render(<Tabs items={items} label="Stakeholder view" />);
    expect(screen.getByRole("tablist", { name: "Stakeholder view" })).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("tabindex", "0");
    expect(tabs[1]).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("CEO panel");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[0]!.id);
  });

  it("moves selection and focus with arrow keys, Home and End (wrapping)", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Stakeholder view" />);
    const [ceo, pm, dev] = screen.getAllByRole("tab");

    await user.click(ceo!);
    await user.keyboard("{ArrowRight}");
    expect(pm).toHaveFocus();
    expect(pm).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("PM panel");

    await user.keyboard("{End}");
    expect(dev).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(ceo).toHaveFocus();

    await user.keyboard("{ArrowLeft}");
    expect(dev).toHaveFocus();

    await user.keyboard("{Home}");
    expect(ceo).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("CEO panel");
  });

  it("selects on click", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Stakeholder view" />);
    await user.click(screen.getByRole("tab", { name: "Developer" }));
    expect(screen.getByRole("tab", { name: "Developer" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Dev panel");
  });
});
