"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Presenter, type PresenterProps } from "./Presenter";

/** The stage is laid out at least this wide, then scaled to fit, so a small preview reads like a real slide. */
const STAGE_MIN_WIDTH = 1280;

/**
 * The brochure's slideshow, playing inline (16:9) on the preview page. Laid out at slide size and
 * scaled down, so it matches full-screen Present exactly; the expand button opens Present there.
 */
export function SlideshowPreview({ className, ...props }: Omit<PresenterProps, "embedded" | "onClose"> & { className?: string }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);

  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e?.contentRect.width ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stageW = Math.max(width, STAGE_MIN_WIDTH);
  const scale = width ? width / stageW : 1;

  return (
    <div
      ref={box}
      className={cn("relative mx-auto aspect-video w-full max-w-[calc(72svh*16/9)] overflow-hidden rounded-2xl bg-[#050c16] shadow-[0_30px_80px_-40px_rgba(5,12,22,0.7)] ring-1 ring-black/10", className)}
    >
      {width > 0 && (
        <div className="absolute top-0 left-0 origin-top-left" style={{ width: stageW, height: (stageW * 9) / 16, transform: `scale(${scale})` }}>
          <Presenter {...props} embedded onClose={() => {}} />
        </div>
      )}
    </div>
  );
}
