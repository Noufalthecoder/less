import { fireEvent, render, screen } from "@testing-library/react";
import { stageMotion } from "@/components/motion/presets";
import { ZH_PAGES } from "@/lib/sim/zenohosp/brochures";
import type { Page } from "@/lib/types";
import { Presenter } from "./Presenter";
import { citedPassages, formatCountable, parseCountable, slideParts, slideSeconds } from "./slides";

vi.mock("next/link", () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

const pages: Page[] = [...ZH_PAGES.ceo].sort((a, b) => a.order - b.order);

describe("present: metric count-up", () => {
  it("counts plain, prefixed and grouped numbers", () => {
    expect(parseCountable("9")).toMatchObject({ value: 9, decimals: 0, prefix: "", suffix: "" });
    expect(parseCountable("₹2.4 Cr")).toMatchObject({ prefix: "₹", value: 2.4, decimals: 1, suffix: " Cr" });
    const g = parseCountable("1,20,000")!;
    expect(formatCountable(g, g.value)).toBe("1,20,000");
    expect(formatCountable(parseCountable("40%")!, 20)).toBe("20%");
  });

  it("leaves values alone when counting would misstate them", () => {
    for (const v of ["24/7", "v2.1.3", "Q4 2026", "Real-time", "1-2 weeks"]) expect(parseCountable(v)).toBeNull();
  });
});

describe("present: slides", () => {
  it("lifts the headline, lede and metrics out of a page and keeps the rest in order", () => {
    const cover = pages[0]!;
    const parts = slideParts(cover);
    expect(parts.title).toBe("Run your hospital on one OS");
    expect(parts.lede?.type).toBe("text");
    expect(parts.metrics).toHaveLength(3);
    expect(parts.rest.every((b) => b.type !== "metric" && b.type !== "heading")).toBe(true);
    expect(1 + 1 + parts.metrics.length + parts.rest.length).toBe(cover.blocks.length);
  });

  it("gives each slide a readable, bounded time and counts cited passages", () => {
    for (const p of pages) expect(slideSeconds(p)).toBeGreaterThanOrEqual(6);
    for (const p of pages) expect(slideSeconds(p)).toBeLessThanOrEqual(14);
    expect(citedPassages(pages)).toBeGreaterThan(0);
  });

  it("uses a dark stage palette for the backdrop", () => {
    const s = stageMotion({ brochureId: "zenohosp-ceo", role: "ceo" });
    expect(s.preset).toBe("aurora");
    expect(s.colors[0].fallback).toBe("#050c16");
  });
});

describe("Presenter", () => {
  it("moves with the keyboard, ends on a closing slide and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Presenter
        title="ZenoHosp for the CEO"
        audience="CEO"
        sourceLabel="zenohosp-brochure.pdf"
        pages={pages}
        backdrop={stageMotion({ brochureId: "zenohosp-ceo", role: "ceo" })}
        upNext={{ label: "For the Product Manager", href: "/app/brochures/zenohosp-pm?present=1" }}
        onClose={onClose}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Presenting ZenoHosp for the CEO" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(`Slide 1 of ${pages.length + 1}: ${pages[0]!.title}`)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText(`Slide 2 of ${pages.length + 1}: ${pages[1]!.title}`)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText(`Slide 1 of ${pages.length + 1}: ${pages[0]!.title}`)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "End" });
    expect(screen.getByText(`Slide ${pages.length + 1} of ${pages.length + 1}: Closing`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Up next: For the Product Manager/ })).toHaveAttribute("href", "/app/brochures/zenohosp-pm?present=1");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("jumps from the progress bar and toggles autoplay", () => {
    render(
      <Presenter title="T" sourceLabel="s.pdf" pages={pages} backdrop={stageMotion({ brochureId: "x" })} autoplay onClose={() => {}} />,
    );
    expect(screen.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Go to slide 3: `) }));
    expect(screen.getByText(`Slide 3 of ${pages.length + 1}: ${pages[2]!.title}`)).toBeInTheDocument();
  });
});

describe("Presenter, embedded in the preview", () => {
  it("is a focusable region with no close button, keys only while focused, and expands at the current slide", () => {
    const onExpand = vi.fn();
    render(
      <Presenter title="ZenoHosp for the CEO" sourceLabel="s.pdf" pages={pages} backdrop={stageMotion({ brochureId: "x" })} embedded onExpand={onExpand} onClose={() => {}} />,
    );
    const region = screen.getByRole("region", { name: "ZenoHosp for the CEO, as a slideshow" });
    expect(screen.queryByRole("button", { name: "Close presentation" })).toBeNull();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText(`Slide 1 of ${pages.length + 1}: ${pages[0]!.title}`)).toBeInTheDocument();
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(screen.getByText(`Slide 2 of ${pages.length + 1}: ${pages[1]!.title}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Present full screen" }));
    expect(onExpand).toHaveBeenCalledWith(1);
  });
});
