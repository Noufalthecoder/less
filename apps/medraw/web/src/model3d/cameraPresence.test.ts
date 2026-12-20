import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from 'y-protocols/awareness';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { ModelCameraPresence } from './cameraPresence';
import type { CameraState } from './data';

function pair() {
  const a = new Awareness(new Y.Doc());
  const b = new Awareness(new Y.Doc());
  a.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }) =>
    applyAwarenessUpdate(b, encodeAwarenessUpdate(a, [...added, ...updated, ...removed]), 'relay'));
  return { a: new ModelCameraPresence(a), b: new ModelCameraPresence(b), rawA: a };
}

const cam = (x: number): CameraState => ({ position: [x, 0, 3], target: [0, 0, 0], zoom: 1 });

afterEach(() => vi.useRealTimers());

describe('ModelCameraPresence', () => {
  it('delivers live cameras only to listeners of that element', () => {
    const { a, b } = pair();
    const heart: CameraState[] = [];
    const knee: CameraState[] = [];
    b.subscribe('heart-el', (c) => heart.push(c));
    b.subscribe('knee-el', (c) => knee.push(c));
    a.publish('heart-el', cam(1));
    expect(heart).toEqual([cam(1)]);
    expect(knee).toEqual([]);
  });

  it('throttles but always sends the latest position', () => {
    vi.useFakeTimers();
    const { a, b } = pair();
    const got: number[] = [];
    b.subscribe('el', (c) => got.push(c.position[0]));
    for (let i = 1; i <= 20; i++) a.publish('el', cam(i));
    expect(got).toEqual([1]);
    vi.advanceTimersByTime(100);
    expect(got).toEqual([1, 20]);
  });

  it('stops streaming on clear and never repeats an old camera', () => {
    const { a, b, rawA } = pair();
    const got: CameraState[] = [];
    b.subscribe('el', (c) => got.push(c));
    a.publish('el', cam(1));
    a.clear();
    expect((rawA.getLocalState() as { model3dCamera: unknown }).model3dCamera).toBeNull();
    rawA.setLocalStateField('pointer', { x: 1, y: 1 });
    expect(got).toHaveLength(1);
  });

  it('sanitises a malformed camera from another client', () => {
    const { b, rawA } = pair();
    const got: CameraState[] = [];
    b.subscribe('el', (c) => got.push(c));
    rawA.setLocalStateField('model3dCamera', { elementId: 'el', rev: 1, camera: { position: ['x', NaN, 1] } });
    expect(got).toHaveLength(1);
    expect(got[0].position.every(Number.isFinite)).toBe(true);
  });
});
