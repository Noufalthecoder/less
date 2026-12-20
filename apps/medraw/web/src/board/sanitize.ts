import type { SceneElement } from './binding';

/**
 * Everything that arrives from other clients is untrusted: a modified client can put anything into the shared
 * document or presence. An element that Excalidraw cannot draw would crash every viewer of the board, and
 * some element types run markup. Only known types with the shape Excalidraw expects are let through.
 */
const ALLOWED_TYPES = new Set(['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'freedraw', 'text', 'image', 'frame', 'embeddable']);
const LINEAR = new Set(['arrow', 'line', 'freedraw']);
const MAX_POINTS = 20_000;
const MAX_TEXT = 100_000;
const MAX_COORD = 1e7;

const finite = (v: unknown, limit = MAX_COORD): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit;
const shortString = (v: unknown, max = 256): v is string => typeof v === 'string' && v.length <= max;
const optional = (v: unknown, ok: (x: unknown) => boolean) => v === undefined || v === null || ok(v);

function validPoints(points: unknown, max: number): boolean {
  if (!Array.isArray(points) || points.length > max) return false;
  for (const p of points) {
    if (!Array.isArray(p) || p.length < 2 || !finite(p[0]) || !finite(p[1])) return false;
  }
  return true;
}

/** True when the element is a known type and has the fields Excalidraw reads without checking. */
export function isSafeElement(el: Record<string, unknown>, opts: { maxPoints?: number } = {}): boolean {
  if (!shortString(el.id, 128) || el.id.length === 0) return false;
  if (typeof el.type !== 'string' || !ALLOWED_TYPES.has(el.type)) return false;
  if (!finite(el.x) || !finite(el.y)) return false;
  if (!optional(el.width, (v) => finite(v)) || !optional(el.height, (v) => finite(v)) || !optional(el.angle, (v) => finite(v, 1000))) return false;
  if (!optional(el.strokeColor, (v) => shortString(v, 64)) || !optional(el.backgroundColor, (v) => shortString(v, 64))) return false;
  if (!optional(el.groupIds, (v) => Array.isArray(v) && v.length <= 64 && v.every((g) => shortString(g, 128)))) return false;
  if (!optional(el.boundElements, (v) => Array.isArray(v) && v.length <= 256)) return false;
  if (!optional(el.index, (v) => shortString(v, 256)) || !optional(el.link, (v) => shortString(v, 2048))) return false;
  if (LINEAR.has(el.type)) {
    if (!validPoints(el.points, opts.maxPoints ?? MAX_POINTS)) return false;
    if (!optional(el.pressures, (v) => Array.isArray(v) && v.length <= MAX_POINTS && v.every((n) => finite(n, 10)))) return false;
  }
  if (el.type === 'text') {
    if (!shortString(el.text, MAX_TEXT) || !optional(el.originalText, (v) => shortString(v, MAX_TEXT))) return false;
    if (!optional(el.fontSize, (v) => finite(v, 10_000))) return false;
  }
  if (el.type === 'image' && !optional(el.fileId, (v) => shortString(v, 128))) return false;
  return true;
}

/** Fields a live-ink preview may carry. Anything else in the presence message is ignored. */
const GHOST_FIELDS = ['type', 'x', 'y', 'width', 'height', 'angle', 'strokeColor', 'backgroundColor', 'fillStyle', 'strokeWidth',
  'strokeStyle', 'roughness', 'roundness', 'points', 'pressures', 'simulatePressure', 'startArrowhead', 'endArrowhead', 'elbowed'] as const;
const GHOST_TYPES = new Set(['freedraw', 'line', 'arrow', 'rectangle', 'ellipse', 'diamond']);
const GHOST_MAX_POINTS = 600;

/** Builds a preview element from another client's presence, or null if it is not a well-formed stroke. */
export function safeGhost(fields: unknown, id: string): SceneElement | null {
  if (!fields || typeof fields !== 'object') return null;
  const src = fields as Record<string, unknown>;
  if (typeof src.type !== 'string' || !GHOST_TYPES.has(src.type)) return null;
  const out: Record<string, unknown> = { id };
  for (const key of GHOST_FIELDS) {
    const v = src[key];
    if (v === undefined) continue;
    if (typeof v === 'string' && v.length > 64) return null;
    if (typeof v === 'number' && !Number.isFinite(v)) return null;
    out[key] = v;
  }
  if (!optional(out.roundness, (v) => typeof v === 'object' && JSON.stringify(v).length < 200)) return null;
  for (const key of ['fillStyle', 'strokeStyle', 'startArrowhead', 'endArrowhead'] as const) {
    if (!optional(out[key], (v) => shortString(v, 32))) return null;
  }
  for (const key of ['strokeWidth', 'roughness'] as const) {
    if (!optional(out[key], (v) => finite(v, 1000))) return null;
  }
  if (!isSafeElement(out, { maxPoints: GHOST_MAX_POINTS })) return null;
  return out as unknown as SceneElement;
}
