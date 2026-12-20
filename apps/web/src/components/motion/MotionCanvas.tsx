"use client";

import type { Gpu } from "vgpu";
import * as React from "react";

import { useReduceMotion } from "@/components/home/motion";
import { cn } from "@/lib/utils";

import { fallbackBackground, hexToRgb, type MotionPreset, type MotionSpec, resolveColor } from "./presets";

const SHADERS: Record<MotionPreset, () => Promise<{ default: import("vgpu").ShaderSource }>> = {
  aurora: () => import("./shaders/aurora.wgsl"),
  flow: () => import("./shaders/flow.wgsl"),
  cells: () => import("./shaders/cells.wgsl"),
};

/** One GPU device for every canvas on the page; null when WebGPU is unavailable. */
let gpuPromise: Promise<Gpu | null> | null = null;
function sharedGpu(): Promise<Gpu | null> {
  if (!gpuPromise) {
    gpuPromise = (async () => {
      if (typeof navigator === "undefined" || !(navigator as Navigator & { gpu?: GPU }).gpu) return null;
      try {
        const { init } = await import("vgpu");
        const gpu = await init();
        void gpu.lost.then(() => {
          gpuPromise = null;
        });
        return gpu;
      } catch {
        return null;
      }
    })();
  }
  return gpuPromise;
}

const FPS = 30;

/**
 * Decorative WebGPU backdrop (vgpu). Renders a CSS gradient first, then fades the shader in.
 * Animates only while on screen and the tab is visible; a single still frame for reduced motion.
 */
export function MotionCanvas({ spec, className, children }: { spec: MotionSpec; className?: string; children?: React.ReactNode }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const reduce = useReduceMotion();
  const [live, setLive] = React.useState(false);
  const { preset, seed, colors } = spec;
  const colorKey = colors.map((c) => `${c.token}:${c.fallback}`).join(",");

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      const gpu = await sharedGpu();
      if (!gpu || cancelled) return;
      const [vgpu, shader] = await Promise.all([import("vgpu"), SHADERS[preset]()]);
      if (cancelled) return;

      // Transparent when empty: the warm CSS gradient shows through instead of a black canvas.
      const s = vgpu.surface(gpu, canvas, { dpr: [1, 1.5], alphaMode: "premultiplied", clearColor: [0, 0, 0, 0] });
      const swatches = colorKey.split(",").map((k) => {
        const [token = "", fallback = ""] = k.split(":");
        return { token, fallback };
      });
      const [a, b, c] = swatches.map((sw) => hexToRgb(resolveColor(sw, canvas))) as [number, number, number][];
      const aspect = () => Math.max(canvas.clientWidth, 1) / Math.max(canvas.clientHeight, 1);
      const fx = vgpu.effect(gpu, shader.default, {
        label: `motion-${preset}`,
        set: { time: 0, seed, aspect: aspect(), colorA: a, colorB: b, colorC: c },
      });
      await fx.compile(s);
      if (cancelled) {
        fx.dispose();
        s.dispose();
        return;
      }
      const start = performance.now();
      const now = () => (reduce ? 4 : (performance.now() - start) / 1000);
      const drawOnce = (t: number) => vgpu.frame(gpu, (f) => {
        fx.set({ time: t });
        f.pass(s, fx);
      });

      let loop: { stop(): void } | null = null;
      let onScreen = false;
      const run = () => {
        const want = onScreen && !reduce && document.visibilityState === "visible";
        if (want && !loop) {
          loop = vgpu.frameLoop(gpu, (f) => {
            fx.set({ time: (performance.now() - start) / 1000 });
            f.pass(s, fx);
          }, { fps: FPS });
        } else if (!want && loop) {
          loop.stop();
          loop = null;
        }
      };

      // A resize wipes the canvas; redraw at once rather than waiting for the next loop tick.
      // Resize callbacks run inside a frame, so the redraw is queued for the next one.
      let redraw = 0;
      const offResize = s.onResize(() => {
        fx.set({ aspect: aspect() });
        cancelAnimationFrame(redraw);
        redraw = requestAnimationFrame(() => {
          if (!loop && !cancelled) drawOnce(now());
        });
      });
      // GPU lost (sleep, driver reset, memory pressure): fade back to the CSS gradient.
      void gpu.lost.then(() => {
        if (!cancelled) setLive(false);
      });

      drawOnce(reduce ? 4 : 0);
      setLive(true);

      const io = new IntersectionObserver(([e]) => {
        onScreen = !!e?.isIntersecting;
        run();
      });
      io.observe(canvas);
      document.addEventListener("visibilitychange", run);

      cleanup = () => {
        io.disconnect();
        document.removeEventListener("visibilitychange", run);
        loop?.stop();
        cancelAnimationFrame(redraw);
        offResize();
        fx.dispose();
        s.dispose();
      };
    })().catch((err: unknown) => {
      // Decorative only: log and keep the CSS gradient.
      console.warn("[motion] WebGPU backdrop unavailable, using the CSS gradient.", err);
      setLive(false);
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [preset, seed, colorKey, reduce]);

  return (
    <div
      className={cn("relative isolate overflow-hidden [background:var(--motion-fallback)]", className)}
      style={{ "--motion-fallback": fallbackBackground(spec) } as React.CSSProperties}
      data-motion={preset}
      data-motion-live={live ? "gpu" : "css"}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        className={cn("absolute inset-0 size-full transition-opacity duration-700", live ? "opacity-100" : "opacity-0")}
      />
      {children && <div className="relative">{children}</div>}
    </div>
  );
}
