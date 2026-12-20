import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Navbar } from "../Navbar";

describe("Navbar", () => {
  it("renders the section links and CTAs", () => {
    render(<Navbar />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const expected: [string, string][] = [
      ["Product", "#understand"],
      ["Intelligence", "#personalize"],
      ["Studio", "#studio"],
      ["Furrow AI", "#furrow"],
      ["Use Cases", "#experience"],
    ];
    for (const [name, href] of expected) {
      expect(within(nav).getByRole("link", { name })).toHaveAttribute("href", href);
    }
    expect(within(nav).getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/documents");
    expect(within(nav).getByRole("link", { name: "Start Creating" })).toHaveAttribute("href", "/documents");
  });

  it("toggles the mobile menu and closes it with Escape", async () => {
    render(<Navbar />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const sheet = screen.getByRole("dialog", { name: "Menu" });
    expect(within(sheet).getByRole("link", { name: /Furrow AI/ })).toHaveAttribute("href", "#furrow");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
