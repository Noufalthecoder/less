import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from 'y-protocols/awareness';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { ExcalidrawYjsBinding, type GestureState, type SceneAdapter, type SceneElement } from './binding';
import { GhostInk, isGhostId } from './ghostInk';

class FakeScene implements SceneAdapter {
  elements: SceneElement[] = [];
  gesture: GestureState = {};
  getElementsIncludingDeleted() {
    return this.elements;
  }
  getGestureState() {
    return this.gesture;
  }
  replaceElements(els: SceneElement[]) {
    this.elements = els;
  }
}

function peer() {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  const scene = new FakeScene();
  const binding = new ExcalidrawYjsBinding(doc, scene);
  const ghost = new GhostInk(awareness, scene);
  return { doc, awareness, scene, binding, ghost };
}

function relay(from: Awareness, to: Awareness) {
  from.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }) =>
    applyAwarenessUpdate(to, encodeAwarenessUpdate(from, [...added, ...updated, ...removed]), 'relay'));
}

const stroke = (version: number, points: number[][]): SceneElement =>
  ({ id: 's1', type: 'freedraw', x: 5, y: 5, width: 10, height: 10, strokeColor: '#000', points, index: 'a1',
    version, versionNonce: version, isDeleted: false });

afterEach(() => vi.useRealTimers());

describe('GhostInk', () => {
  it('shows a remote in-progress stroke and removes it when the stroke ends', () => {
    vi.useFakeTimers();
    const a = peer();
    const b = peer();
    relay(a.awareness, b.awareness);
    a.ghost.publishLocal(stroke(1, [[0, 0], [1, 1]]));
    const ghosts = b.scene.elements.filter((e) => isGhostId(e.id));
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0].points).toEqual([[0, 0], [1, 1]]);
    expect(ghosts[0].locked).toBe(true);

    vi.advanceTimersByTime(100);
    a.ghost.publishLocal(stroke(2, [[0, 0], [1, 1], [2, 2]]));
    expect((b.scene.elements.find((e) => isGhostId(e.id))!.points as unknown[]).length).toBe(3);

    a.ghost.publishLocal(null);
    expect(b.scene.elements.filter((e) => isGhostId(e.id))).toHaveLength(0);
  });

  it('never writes a ghost into the shared document', () => {
    const a = peer();
    const b = peer();
    relay(a.awareness, b.awareness);
    a.ghost.publishLocal(stroke(1, [[0, 0], [3, 3]]));
    b.binding.onLocalChange(b.scene.elements, b.scene.gesture);
    expect([...b.doc.getMap('elements').keys()]).toEqual([]);
  });

  it('keeps real elements untouched and ghosts on top', () => {
    const a = peer();
    const b = peer();
    relay(a.awareness, b.awareness);
    b.scene.elements = [{ id: 'r1', type: 'rectangle', x: 0, y: 0, index: 'a5', version: 3, versionNonce: 1 }];
    a.ghost.publishLocal(stroke(1, [[0, 0], [3, 3]]));
    expect(b.scene.elements.map((e) => e.id)[0]).toBe('r1');
    expect(b.scene.elements[0].version).toBe(3);
    expect(isGhostId(b.scene.elements[1].id)).toBe(true);
  });

  it('thins very long strokes before sending', () => {
    const a = peer();
    const b = peer();
    relay(a.awareness, b.awareness);
    const long = Array.from({ length: 5000 }, (_, i) => [i, i]);
    a.ghost.publishLocal(stroke(1, long));
    const pts = b.scene.elements.find((e) => isGhostId(e.id))!.points as number[][];
    expect(pts.length).toBeLessThanOrEqual(401);
    expect(pts[pts.length - 1]).toEqual([4999, 4999]);
  });
});
