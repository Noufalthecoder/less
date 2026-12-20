import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useLiveReaderHref, useSimStore } from "@/lib/sim/store";
import { ZH_ROLES } from "@/lib/sim/zenohosp/constants";

import { ZhReader } from "./ZhReader";

const s = () => useSimStore.getState();
const ceo = ZH_ROLES.find((r) => r.id === "ceo")!;

describe("Open live reader", () => {
  beforeEach(() => act(() => s().resetDemo()));

  it("opens the sample proposal until brochures are generated, then the first generated one", async () => {
    const { result } = renderHook(() => useLiveReaderHref());
    await waitFor(() => expect(result.current).toBe("/b/northwind"));
    act(() => s().zhGenerate({ roles: ["pm", "ceo"], keywords: [] }));
    expect(result.current).toBe("/b/zenohosp-ceo?preview=1");
  });

  it("a generated brochure is still unpublished at its share link", async () => {
    act(() => s().zhGenerate({ roles: ["ceo", "pm"], keywords: [] }));
    render(<ZhReader role={ceo} />);
    expect(await screen.findByText("Not published yet")).toBeInTheDocument();
  });

  it("the preview shows it, with the brochures generated alongside", async () => {
    act(() => s().zhGenerate({ roles: ["ceo", "pm"], keywords: [], client: "SRM Hospitals" }));
    render(<ZhReader role={ceo} preview />);
    const banner = await screen.findByTestId("preview-banner");
    expect(banner).toHaveTextContent("generated for SRM Hospitals, not published yet");
    expect(screen.getByRole("link", { name: "Product Manager" })).toHaveAttribute("href", "/b/zenohosp-pm?preview=1");
    expect(screen.getByRole("link", { name: "CEO" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByText("Not published yet")).not.toBeInTheDocument();
  });
});
