import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingPage } from "./LandingPage";

describe("LandingPage", () => {
  it("renders the hero headline as the only h1", () => {
    render(<LandingPage />);
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Turn every document into a conversation.");
  });

  it("renders the key section headings", () => {
    render(<LandingPage />);
    for (const name of [
      "Every answer has a source.",
      "Find the friction before your reader does.",
      "Open source. Runs on your machine.",
      "Less to read. More to decide.",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
  });

  it("links CTAs to the demo and documents app", () => {
    render(<LandingPage />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).getByRole("link", { name: /try the live demo/i })).toHaveAttribute("href", "/demo");
    expect(within(nav).getByRole("link", { name: "Open app" })).toHaveAttribute("href", "/documents");
    const uploads = screen.getAllByRole("link", { name: /upload a document/i });
    expect(uploads.every((a) => a.getAttribute("href") === "/documents")).toBe(true);
  });

  it("lists the local models and the privacy statement", () => {
    render(<LandingPage />);
    expect(screen.getByText("qwen2.5 · 7B")).toBeInTheDocument();
    expect(screen.getByText("bge-m3")).toBeInTheDocument();
    expect(screen.getByText("No document leaves your infrastructure.")).toBeInTheDocument();
  });

  it("has an accessible stakeholder tablist", () => {
    render(<LandingPage />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["CEO", "PM", "Developer", "Procurement"]);
  });
});
