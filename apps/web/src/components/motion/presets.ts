/**
 * Brochure motion: decorative WebGPU backdrops (vgpu) for generated brochures.
 *
 * Motion never carries content. Every claim stays in the cited blocks; a backdrop only sets the
 * mood for its reader. Each stakeholder gets its own preset, and each page a different seed, so
 * pages feel related but not identical.
 */

export type MotionPreset = "aurora" | "flow" | "cells";
export type MotionVariant = "hero" | "band";

export interface MotionSpec {
  preset: MotionPreset;
  /** Shifts the noise field so each page looks different. */
  seed: number;
  /** Three sRGB hex colours: base, mid, highlight. */
  colors: readonly [string, string, string];
  /** "hero": tall cover backdrop. "band": slim strip on the other pages. */
  variant: MotionVariant;
}

export const MOTION_PRESETS: Record<MotionPreset, { label: string; colors: readonly [string, string, string] }> = {
  aurora: { label: "Aurora", colors: ["#FFF4D9", "#FFE9A8", "#EB5027"] }, // cream → butter → accent
  flow: { label: "Flow", colors: ["#FFE7D6", "#FDE3DE", "#EB5027"] }, // peach → rose → accent
  cells: { label: "Cells", colors: ["#FFFBF0", "#FFE7D6", "#C23A14"] }, // canvas → peach → accent ink
};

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

/** "#EB5027" → [0.92, 0.31, 0.15] for a vec3f uniform. */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** CSS stand-in shown before WebGPU starts, when it is unavailable, or for reduced motion. */
export function fallbackBackground({ colors, seed }: Pick<MotionSpec, "colors" | "seed">): string {
  const [a, b, c] = colors;
  const x = 60 + Math.round((seed * 13) % 35);
  return `radial-gradient(120% 140% at ${x}% 0%, ${c}33 0%, transparent 55%), radial-gradient(90% 120% at 10% 100%, ${b} 0%, transparent 60%), linear-gradient(120deg, ${a}, ${b})`;
}
