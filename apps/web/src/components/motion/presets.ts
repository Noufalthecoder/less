/**
 * Brochure motion: decorative WebGPU backdrops (vgpu) for generated brochures.
 *
 * Motion never carries content. Every claim stays in the cited blocks; a backdrop only sets the
 * mood for its reader. Each stakeholder gets its own preset, and each page a different seed, so
 * pages feel related but not identical.
 */

export type MotionPreset = "aurora" | "flow" | "cells";
export type MotionVariant = "hero" | "band";

/** A palette token (e.g. "accent" → --color-lx-accent) with the hex used when it can't be read. */
export interface Swatch {
  token: string;
  fallback: string;
}

export interface MotionSpec {
  preset: MotionPreset;
  /** Shifts the noise field so each page looks different. */
  seed: number;
  /** Base, mid and highlight colours, read from the app palette so a theme switch carries over. */
  colors: readonly [Swatch, Swatch, Swatch];
  /** "hero": tall cover backdrop. "band": slim strip on the other pages. */
  variant: MotionVariant;
}

const sw = (token: string, fallback: string): Swatch => ({ token, fallback });

/** Fallback hexes are the sea palette (globals.css); the live tokens win when present. */
export const MOTION_PRESETS: Record<MotionPreset, { label: string; colors: readonly [Swatch, Swatch, Swatch] }> = {
  aurora: { label: "Aurora", colors: [sw("cream", "#e6f4f7"), sw("butter", "#bfeaf2"), sw("accent", "#0f9ab3")] },
  flow: { label: "Flow", colors: [sw("peach", "#e3f5f9"), sw("blush", "#cdeef4"), sw("accent", "#0f9ab3")] },
  cells: { label: "Cells", colors: [sw("canvas", "#f5fbfc"), sw("peach", "#e3f5f9"), sw("accent-ink", "#0b7d93")] },
};

/** CSS for a swatch: the live palette variable, falling back to its hex. */
export const cssColor = (s: Swatch) => `var(--color-lx-${s.token}, ${s.fallback})`;

/** The swatch's current hex, read from the document (browser only). */
export function resolveColor(s: Swatch, root?: Element): string {
  if (typeof window === "undefined") return s.fallback;
  const v = getComputedStyle(root ?? document.documentElement).getPropertyValue(`--color-lx-${s.token}`).trim();
  return /^#[0-9a-f]{3,8}$/i.test(v) ? v : s.fallback;
}

/** Which preset each stakeholder's brochure uses. Anything else gets Aurora. */
const ROLE_PRESET: Record<string, MotionPreset> = {
  ceo: "aurora",
  executive: "aurora",
  cfo: "aurora",
  pm: "flow",
  product: "flow",
  product_manager: "flow",
  dev: "cells",
  developer: "cells",
  cto: "cells",
};

export function presetForRole(role?: string | null): MotionPreset {
  if (!role) return "aurora";
  const key = role.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
  return ROLE_PRESET[key] ?? (/dev|tech|engineer|architect/.test(key) ? "cells" : /product|pm\b/.test(key) ? "flow" : "aurora");
}

/** Small stable hash so the same brochure always gets the same look. */
function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 37;
}

/** Motion for one page of a generated brochure: a hero on the cover, a band on every other page. */
export function motionFor({ brochureId, role, pageIndex }: { brochureId: string; role?: string | null; pageIndex: number }): MotionSpec {
  const preset = presetForRole(role);
  return {
    preset,
    seed: hashSeed(brochureId) + pageIndex * 1.7,
    colors: MOTION_PRESETS[preset].colors,
    variant: pageIndex === 0 ? "hero" : "band",
  };
}

/**
 * Dark "stage" palette for Present mode: deep navy into teal with an aqua highlight. The tokens are
 * stage-only (no app variable), so the hexes always apply and the light app theme never bleeds in.
 */
const STAGE_COLORS: Record<MotionPreset, readonly [Swatch, Swatch, Swatch]> = {
  aurora: [sw("stage-base", "#050c16"), sw("stage-mid", "#0b3244"), sw("stage-glow", "#3cc6d9")],
  flow: [sw("stage-base", "#060d17"), sw("stage-mid", "#102a40"), sw("stage-glow", "#5fd4e4")],
  cells: [sw("stage-base", "#040a11"), sw("stage-mid", "#0b2130"), sw("stage-glow", "#1fb3c9")],
};

/** The full-bleed backdrop for a brochure presented as a slideshow. */
export function stageMotion({ brochureId, role }: { brochureId: string; role?: string | null }): MotionSpec {
  const preset = presetForRole(role);
  return { preset, seed: hashSeed(brochureId), colors: STAGE_COLORS[preset], variant: "hero" };
}

/** "#EB5027" → [0.92, 0.31, 0.15] for a vec3f uniform. */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** CSS stand-in shown before WebGPU starts, when it is unavailable, or for reduced motion. */
export function fallbackBackground({ colors, seed }: Pick<MotionSpec, "colors" | "seed">): string {
  const [a, b, c] = colors.map(cssColor) as [string, string, string];
  const x = 60 + Math.round((seed * 13) % 35);
  return `radial-gradient(120% 140% at ${x}% 0%, color-mix(in srgb, ${c} 20%, transparent) 0%, transparent 55%), radial-gradient(90% 120% at 10% 100%, ${b} 0%, transparent 60%), linear-gradient(120deg, ${a}, ${b})`;
}
