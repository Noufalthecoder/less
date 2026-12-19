"use client";

import { useInView } from "motion/react";
import { type RefObject, useEffect, useRef, useState } from "react";

import { useReduceMotion } from "../../motion";

export { useReduceMotion };

/** True while the element is on screen and the user allows motion — use to run/pause loops. */
export function useLiveLoop<T extends Element>(margin = "0px"): [RefObject<T | null>, boolean, boolean] {
  const ref = useRef<T>(null);
  const reduce = useReduceMotion();
  const inView = useInView(ref, { margin: margin as `${number}px` });
  return [ref, inView && !reduce, reduce];
}

/**
 * Scales a fixed-size design stage to its container width, so pixel-precise
 * SVG connections stay aligned at every breakpoint.
 */
export function useStageScale(designWidth: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setScale(Math.min(1, entry.contentRect.width / designWidth));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [designWidth]);
  return { ref, scale };
}
