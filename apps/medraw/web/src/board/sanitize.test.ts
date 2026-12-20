import { describe, expect, it } from 'vitest';
import { isSafeElement, safeGhost } from './sanitize';

const rect = { id: 'r1', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, strokeColor: '#000', index: 'a0' };

describe('sanitize (data from other clients)', () => {
  it('accepts normal elements', () => {
    expect(isSafeElement(rect)).toBe(true);
    expect(isSafeElement({ ...rect, type: 'freedraw', points: [[0, 0], [1, 2]], pressures: [0.5, 0.5] })).toBe(true);
    expect(isSafeElement({ ...rect, type: 'text', text: 'नमस्ते', originalText: 'नमस्ते', fontSize: 20 })).toBe(true);
    expect(isSafeElement({ ...rect, type: 'embeddable', link: 'medraw-model3d:builtin:heart' })).toBe(true);
  });

  it('rejects element types that run markup or that medraw never creates', () => {
    for (const type of ['iframe', 'magicframe', 'selection', 'script', '']) {
      expect(isSafeElement({ ...rect, type })).toBe(false);
    }
  });

  it('rejects shapes that would crash the renderer', () => {
    expect(isSafeElement({ ...rect, type: 'freedraw' })).toBe(false);
    expect(isSafeElement({ ...rect, type: 'line', points: [[0, 0], ['x', 1]] })).toBe(false);
    expect(isSafeElement({ ...rect, type: 'arrow', points: 'nope' })).toBe(false);
    expect(isSafeElement({ ...rect, type: 'text' })).toBe(false);
    expect(isSafeElement({ ...rect, x: Number.NaN })).toBe(false);
    expect(isSafeElement({ ...rect, width: Infinity })).toBe(false);
    expect(isSafeElement({ ...rect, id: 5 })).toBe(false);
    expect(isSafeElement({ ...rect, groupIds: 'g' })).toBe(false);
    expect(isSafeElement({ ...rect, type: 'freedraw', points: Array.from({ length: 30_000 }, () => [0, 0]) })).toBe(false);
    expect(isSafeElement({ ...rect, type: 'text', text: 'x'.repeat(200_000) })).toBe(false);
  });

  it('builds a live-ink preview only from well-formed strokes and ignores extra fields', () => {
    const ok = safeGhost({ type: 'freedraw', x: 1, y: 2, points: [[0, 0], [3, 4]], strokeColor: '#111', customData: { evil: true }, link: 'x' }, 'ghost:1');
    expect(ok).not.toBeNull();
    expect(ok).not.toHaveProperty('customData');
    expect(ok).not.toHaveProperty('link');
    expect(safeGhost({ type: 'iframe', x: 0, y: 0 }, 'ghost:1')).toBeNull();
    expect(safeGhost({ type: 'text', x: 0, y: 0, text: 'hi' }, 'ghost:1')).toBeNull();
    expect(safeGhost({ type: 'freedraw', x: 0, y: 0, points: Array.from({ length: 5000 }, () => [0, 0]) }, 'ghost:1')).toBeNull();
    expect(safeGhost({ type: 'freedraw', x: 0, y: 0 }, 'ghost:1')).toBeNull();
    expect(safeGhost('nope', 'ghost:1')).toBeNull();
  });
});
