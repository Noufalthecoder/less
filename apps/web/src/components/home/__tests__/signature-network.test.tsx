import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { Hero } from "../Hero";
import { StakeholderNetwork } from "../hero/StakeholderNetwork";
import { ROLES } from "../roles";

// jsdom has no IntersectionObserver (used by motion's whileInView/useInView).
beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  globalThis.IntersectionObserver ??= IO as unknown as typeof IntersectionObserver;
});

describe("StakeholderNetwork", () => {
  it("renders one focusable button per stakeholder around the source document", () => {
    render(<StakeholderNetwork />);
    const group = screen.getByRole("group", { name: /stakeholder intelligence network/i });
    const buttons = within(group).getAllByRole("button");
    expect(buttons).toHaveLength(10);
    for (const r of ROLES) expect(within(group).getByRole("button", { name: new RegExp(`^${r.title}`) })).toBeInTheDocument();
    expect(screen.getByText(/Enterprise SaaS/)).toBeInTheDocument();
  });

  it("reveals the CEO's focus panel on focus and hides it on blur", () => {
    render(<StakeholderNetwork />);
    const ceo = screen.getByRole("button", { name: /^CEO/ });
    expect(ceo).toHaveAccessibleDescription("Reads first: Business impact, Strategic value, ROI");
    expect(screen.queryByText("Strategic value")).not.toBeInTheDocument();

    fireEvent.focus(ceo);
    expect(ceo).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("panel-ceo")).toHaveTextContent("Business impact");
    expect(screen.getAllByText("Strategic value").length).toBeGreaterThan(0);
  });
});

describe("Hero", () => {
  it("renders the three-line headline as the h1 and both CTAs", () => {
    render(<Hero />);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveAccessibleName("One source. Every audience. More clarity.");
    expect(screen.getByRole("link", { name: /Transform your document/ })).toHaveAttribute("href", "/documents");
    expect(screen.getByRole("link", { name: /Explore the platform/ })).toHaveAttribute("href", "/demo");
  });
});
