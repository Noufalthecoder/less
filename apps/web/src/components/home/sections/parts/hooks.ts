"use client";

import { useInView } from "motion/react";
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/**
 * Hydration-safe reduced-motion preference: false on the server and during hydration,
 * then the real user preference (avoids SSR/client markup mismatches).
 */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(QUERY).matches),
    () => false,
  );
}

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
