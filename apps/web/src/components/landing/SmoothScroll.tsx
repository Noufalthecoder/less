"use client";

import Lenis from "lenis";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";

/** Damped wheel scrolling (as on the reference). Native scroll is kept, so sticky scenes and useScroll still work. */
export function SmoothScroll() {
  const reduce = useReduceMotion();
  React.useEffect(() => {
    if (reduce) return;
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, anchors: false });
    const w = window as unknown as { __lenis?: Lenis };
    w.__lenis = lenis;
    let id = 0;
    const raf = (t: number) => {
      lenis.raf(t);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
      delete w.__lenis;
    };
  }, [reduce]);
  return null;
}
