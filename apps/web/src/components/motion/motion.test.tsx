import { render, waitFor } from "@testing-library/react";
import { MotionCanvas } from "./MotionCanvas";
import { hexToRgb, motionFor, presetForRole } from "./presets";

describe("brochure motion", () => {
  it("gives each stakeholder its own preset, Aurora by default", () => {
    expect(presetForRole("ceo")).toBe("aurora");
    expect(presetForRole("Product Manager")).toBe("flow");
    expect(presetForRole("Developer")).toBe("cells");
    expect(presetForRole("Developer / Technical Lead")).toBe("cells");
    expect(presetForRole("CEO / Executive")).toBe("aurora");
    expect(presetForRole(null)).toBe("aurora");
  });

  it("puts a hero on the cover, a band elsewhere, with a stable per-page seed", () => {
    const cover = motionFor({ brochureId: "zenohosp-pm", role: "pm", pageIndex: 0 });
    const p2 = motionFor({ brochureId: "zenohosp-pm", role: "pm", pageIndex: 1 });
    expect(cover.variant).toBe("hero");
    expect(p2.variant).toBe("band");
    expect(p2.seed).not.toBe(cover.seed);
    expect(motionFor({ brochureId: "zenohosp-pm", role: "pm", pageIndex: 0 })).toEqual(cover);
  });

  it("converts hex colours for shader uniforms", () => {
    expect(hexToRgb("#FFFFFF")).toEqual([1, 1, 1]);
    expect(hexToRgb("#000")).toEqual([0, 0, 0]);
  });

  it("falls back to the CSS gradient when WebGPU is unavailable", async () => {
    const { container } = render(<MotionCanvas spec={motionFor({ brochureId: "b", role: "dev", pageIndex: 0 })} />);
    const el = container.querySelector<HTMLElement>("[data-motion]")!;
    expect(el.dataset.motion).toBe("cells");
    expect(el.style.getPropertyValue("--motion-fallback")).toContain("gradient");
    await waitFor(() => expect(el.dataset.motionLive).toBe("css"));
    expect(container.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
  });
});
