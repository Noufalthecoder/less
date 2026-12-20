import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LiveSwarm } from "./LiveSwarm";

describe("LiveSwarm", () => {
  it("shows the agent swarm while a live brochure is generating", () => {
    render(<LiveSwarm title="SRM Hospitals Proposal" />);
    expect(screen.getByTestId("live-swarm")).toBeTruthy();
    expect(screen.getByText("Generating SRM Hospitals Proposal")).toBeTruthy();
    expect(screen.getAllByTitle("furrow-02").length).toBeGreaterThan(0);
  });
});
