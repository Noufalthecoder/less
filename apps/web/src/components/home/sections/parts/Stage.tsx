"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useStageScale } from "./hooks";

/** Fixed-coordinate design stage (W×H px) scaled down to fit its container. */
export function Stage({
  width,
  height,
  children,
  className,
}: {
  width: number;
  height: number;
  children: ReactNode;
  className?: string;
}) {
  const { ref, scale } = useStageScale(width);
  return (
    <div ref={ref} className={cn("relative w-full", className)} style={{ height: height * scale }}>
      <div
        className="absolute top-0 left-1/2 origin-top"
        style={{ width, height, transform: `translateX(-50%) scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
