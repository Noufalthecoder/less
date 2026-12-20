import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PRICING_TIERS } from "@/lib/pricing";

import { PricingPage } from "./PricingPage";

describe("PricingPage", () => {
  it("shows every tier with its monthly price", () => {
    render(<PricingPage />);
    for (const t of PRICING_TIERS) expect(screen.getByRole("heading", { name: t.name })).toBeTruthy();
    expect(screen.getByText("$19")).toBeTruthy();
    expect(screen.getByText("$59")).toBeTruthy();
    expect(screen.getByText("$149")).toBeTruthy();
    expect(screen.getByText("Custom")).toBeTruthy();
  });

  it("marks Growth as the most popular plan", () => {
    render(<PricingPage />);
    expect(screen.getByText("Most popular")).toBeTruthy();
  });
});
