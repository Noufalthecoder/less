import { render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { Experience, QUESTION, SOURCES } from "../sections/Experience";
import { stubIntersectionObserver } from "./sections-setup";

beforeAll(stubIntersectionObserver);

describe("Experience", () => {
  it("shows the reader question and a source-cited answer", async () => {
    render(<Experience />);
    expect(screen.getByText(QUESTION)).toBeInTheDocument();
    expect(QUESTION).toBe("What does this mean for our business?");
    const chat = screen.getByRole("complementary", { name: /source-grounded/i });
    for (const s of SOURCES) {
      expect(chat).toHaveTextContent(`[${s.n}] ${s.page}, ${s.section}`);
    }
    // visible inline citations appear once the answer has streamed in
    await waitFor(() => expect(screen.getAllByTestId("citation")).toHaveLength(2), { timeout: 4000 });
    expect(screen.getByRole("button", { name: /helpful/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /still unclear/i })).toBeInTheDocument();
  });
});
