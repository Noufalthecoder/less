import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { ExcalidrawYjsBinding, type GestureState, type SceneAdapter, type SceneElement } from './binding';

class FakeScene implements SceneAdapter {
  elements: SceneElement[] = [];
  gesture: GestureState = {};
  replaceCalls = 0;
  sanitize?: (el: SceneElement) => SceneElement | null;
  getElementsIncludingDeleted() {
    return this.elements;
  }
  getGestureState() {
    return this.gesture;
  }
  replaceElements(els: SceneElement[]) {
    this.replaceCalls++;
    this.elements = els;
  }
  /** Simulates a local Excalidraw edit: new object, bumped version. */
  edit(id: string, patch: Record<string, unknown>) {
    this.elements = this.elements.map((e) =>
      e.id === id ? { ...e, ...patch, version: e.version + 1, versionNonce: Math.random() } : e,
    );
  }
  add(el: SceneElement) {
    this.elements = [...this.elements, el];
  }
}

function rect(id: string, extra: Record<string, unknown> = {}): SceneElement {
  return { id, type: 'rectangle', x: 0, y: 0, width: 10, height: 10, strokeColor: '#000', index: 'a0',
    isDeleted: false, version: 1, versionNonce: 1, updated: 1, ...extra };
}

/** A client = doc + fake scene + binding; `link` relays updates like the sync server. */
function client() {
  const doc = new Y.Doc();
  const scene = new FakeScene();
  const binding = new ExcalidrawYjsBinding(doc, scene);
  const change = () => binding.onLocalChange(scene.elements, scene.gesture);
  return { doc, scene, binding, change };
}

function link(a: Y.Doc, b: Y.Doc) {
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)), 'relay');
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b, Y.encodeStateVector(a)), 'relay');
  a.on('update', (u: Uint8Array, origin: unknown) => origin !== 'relay' && Y.applyUpdate(b, u, 'relay'));
  b.on('update', (u: Uint8Array, origin: unknown) => origin !== 'relay' && Y.applyUpdate(a, u, 'relay'));
}

const fieldsOf = (doc: Y.Doc, id: string) => (doc.getMap('elements').get(id) as Y.Map<unknown>).toJSON();

describe('ExcalidrawYjsBinding', () => {
  it('writes a new element in one transaction without local-only fields', () => {
    const a = client();
    let updates = 0;
    a.doc.on('update', () => updates++);
    a.scene.add(rect('r1'));
    a.change();
    expect(updates).toBe(1);
    const f = fieldsOf(a.doc, 'r1');
    expect(f.x).toBe(0);
    expect(f).not.toHaveProperty('version');
    expect(f).not.toHaveProperty('versionNonce');
    expect(f).not.toHaveProperty('updated');
  });

  it('writes only the fields that changed', () => {
    const a = client();
    a.scene.add(rect('r1'));
    a.change();
    const written: string[] = [];
    (a.doc.getMap('elements').get('r1') as Y.Map<unknown>).observe((e) => written.push(...e.keysChanged));
    a.scene.edit('r1', { x: 50, y: 60 });
    a.change();
    expect(written.sort()).toEqual(['x', 'y']);
  });

  it('skips unchanged versions and never echoes remote changes back', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    a.scene.add(rect('r1'));
    a.change();
    expect(b.scene.elements.map((e) => e.id)).toEqual(['r1']);
    let bWrites = 0;
    b.doc.on('update', (_u: Uint8Array, origin: unknown) => origin !== 'relay' && bWrites++);
    b.change();
    b.change();
    expect(bWrites).toBe(0);
  });

  it('C1: concurrent move and recolour both survive', () => {
    const a = client();
    const b = client();
    a.scene.add(rect('r1'));
    a.change();
    Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc));
    a.scene.edit('r1', { x: 100 });
    a.change();
    b.scene.edit('r1', { strokeColor: '#f00' });
    b.change();
    link(a.doc, b.doc);
    for (const c of [a, b]) {
      const el = c.scene.elements.find((e) => e.id === 'r1')!;
      expect(el.x).toBe(100);
      expect(el.strokeColor).toBe('#f00');
    }
  });

  it('C3: delete wins over a concurrent edit, and the edit is kept for restore', () => {
    const a = client();
    const b = client();
    a.scene.add(rect('r1'));
    a.change();
    Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc));
    a.scene.edit('r1', { isDeleted: true });
    a.change();
    b.scene.edit('r1', { strokeColor: '#0f0' });
    b.change();
    link(a.doc, b.doc);
    for (const c of [a, b]) {
      const el = c.scene.elements.find((e) => e.id === 'r1')!;
      expect(el.isDeleted).toBe(true);
      expect(el.strokeColor).toBe('#0f0');
    }
  });

  it('C10: 1,000 pasted shapes are one update and one remote repaint', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    let updates = 0;
    a.doc.on('update', () => updates++);
    for (let i = 0; i < 1000; i++) a.scene.add(rect(`p${i}`, { index: `a${String(i).padStart(4, '0')}` }));
    a.change();
    expect(updates).toBe(1);
    expect(b.scene.replaceCalls).toBe(1);
    expect(b.scene.elements).toHaveLength(1000);
  });

  it('holds remote changes to an element being dragged until the gesture ends', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    a.scene.add(rect('r1'));
    a.change();
    b.scene.gesture = { selectedElementsAreBeingDragged: true, selectedElementIds: { r1: true } };
    a.scene.edit('r1', { strokeColor: '#00f' });
    a.change();
    expect(b.scene.elements.find((e) => e.id === 'r1')!.strokeColor).toBe('#000');
    b.scene.edit('r1', { x: 33 });
    b.change();
    b.scene.gesture = {};
    b.binding.flushHeld();
    const el = b.scene.elements.find((e) => e.id === 'r1')!;
    expect(el.strokeColor).toBe('#00f');
    expect(el.x).toBe(33);
    expect(a.scene.elements.find((e) => e.id === 'r1')!.x).toBe(33);
  });

  it('also holds during multi-select resize, rotate and arrow endpoint drags', () => {
    for (const gesture of [
      { isResizing: true, selectedElementIds: { r1: true } },
      { isRotating: true, selectedElementIds: { r1: true } },
      { selectedLinearElement: { elementId: 'r1', isDragging: true } },
    ]) {
      const a = client();
      const b = client();
      link(a.doc, b.doc);
      a.scene.add(rect('r1'));
      a.change();
      b.scene.gesture = gesture;
      a.scene.edit('r1', { strokeColor: '#123' });
      a.change();
      expect(b.scene.elements.find((e) => e.id === 'r1')!.strokeColor).toBe('#000');
      b.scene.gesture = {};
      b.binding.flushHeld();
      expect(b.scene.elements.find((e) => e.id === 'r1')!.strokeColor).toBe('#123');
    }
  });

  it('does not overwrite a local edit whose onChange has not run yet', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    a.scene.add(rect('r1'));
    a.change();
    b.scene.edit('r1', { y: 77 });
    a.scene.edit('r1', { strokeColor: '#abc' });
    a.change();
    expect(b.scene.elements.find((e) => e.id === 'r1')!.y).toBe(77);
    b.change();
    for (const c of [a, b]) {
      const el = c.scene.elements.find((e) => e.id === 'r1')!;
      expect(el.y).toBe(77);
      expect(el.strokeColor).toBe('#abc');
    }
  });

  it('does not write an element while it is still being drawn', () => {
    const a = client();
    a.scene.add(rect('f1', { type: 'freedraw' }));
    a.scene.gesture = { newElement: { id: 'f1' } };
    a.change();
    expect(a.doc.getMap('elements').has('f1')).toBe(false);
    a.scene.gesture = {};
    a.change();
    expect(a.doc.getMap('elements').has('f1')).toBe(true);
  });

  it('C6: orders by (index, id) identically on every device', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    a.scene.add(rect('zz', { index: 'a1' }));
    a.scene.add(rect('aa', { index: 'a1' }));
    a.scene.add(rect('mm', { index: 'a0' }));
    a.change();
    expect(b.scene.elements.map((e) => e.id)).toEqual(['mm', 'aa', 'zz']);
  });

  it('drops remote elements the scene refuses, without disturbing the rest', () => {
    const a = client();
    const b = client();
    b.scene.sanitize = (el) => (el.type === 'iframe' ? null : el);
    link(a.doc, b.doc);
    a.scene.add(rect('ok'));
    a.scene.add(rect('bad', { type: 'iframe' }));
    a.change();
    expect(b.scene.elements.map((e) => e.id)).toEqual(['ok']);
    b.change();
    expect(fieldsOf(a.doc, 'bad').type).toBe('iframe');
  });

  it('a view-only device never writes, not even locally computed repairs', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    a.scene.add(rect('r1'));
    a.change();
    b.binding.setReadOnly(true);
    let bWrites = 0;
    b.doc.on('update', (_u: Uint8Array, origin: unknown) => origin !== 'relay' && bWrites++);
    b.scene.edit('r1', { index: 'zz', x: 5 });
    b.change();
    expect(bWrites).toBe(0);
  });

  it('does not write back an index renumbered by the editor right after a remote change (C6)', () => {
    const a = client();
    const b = client();
    link(a.doc, b.doc);
    a.scene.add(rect('r1', { index: 'a1' }));
    a.change();
    let bWrites = 0;
    b.doc.on('update', (_u: Uint8Array, origin: unknown) => origin !== 'relay' && bWrites++);
    a.scene.edit('r1', { strokeColor: '#00f' });
    a.change();
    b.scene.edit('r1', { index: 'a1V' });
    b.change();
    expect(bWrites).toBe(0);
    // A later reorder by the user is a real edit and is written.
    b.scene.edit('r1', { index: 'a9' });
    b.change();
    expect(bWrites).toBe(1);
    expect(fieldsOf(a.doc, 'r1').index).toBe('a9');
  });

  it('customData entries merge: one user rotates a model while another pins a label, and both survive', () => {
    const a = client();
    const b = client();
    a.scene.add(rect('m1', { type: 'embeddable', customData: { kind: 'model3d', camera: { zoom: 1 } } }));
    a.change();
    Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc));
    a.scene.edit('m1', { customData: { kind: 'model3d', camera: { zoom: 2 } } });
    a.change();
    b.scene.edit('m1', { customData: { kind: 'model3d', camera: { zoom: 1 }, 'pin:p1': { label: 'Aorta' } } });
    b.change();
    link(a.doc, b.doc);
    for (const c of [a, b]) {
      const data = c.scene.elements.find((e) => e.id === 'm1')!.customData as Record<string, any>;
      expect(data.camera).toEqual({ zoom: 2 });
      expect(data['pin:p1']).toEqual({ label: 'Aorta' });
      expect(data.kind).toBe('model3d');
    }
    // Removing an entry removes it for everyone.
    b.scene.edit('m1', { customData: { kind: 'model3d', camera: { zoom: 2 } } });
    b.change();
    expect(a.scene.elements.find((e) => e.id === 'm1')!.customData).toEqual({ kind: 'model3d', camera: { zoom: 2 } });
    expect([...(a.doc.getMap('elements').get('m1') as Y.Map<unknown>).keys()].filter((k) => k.startsWith('customData')).sort())
      .toEqual(['customData.camera', 'customData.kind']);
  });

  it('reads a whole-value customData from an older client and upgrades it on the next change without losing entries', () => {
    const doc = new Y.Doc();
    const legacy = new Y.Map<unknown>();
    for (const [k, v] of Object.entries({ id: 'm1', type: 'embeddable', x: 0, y: 0, index: 'a0',
      customData: { kind: 'model3d', pins: [{ id: 'p1', label: 'Old pin' }], camera: { zoom: 1 } } })) legacy.set(k, v);
    doc.getMap('elements').set('m1', legacy);
    const scene = new FakeScene();
    const binding = new ExcalidrawYjsBinding(doc, scene);
    expect(scene.elements[0].customData).toEqual({ kind: 'model3d', pins: [{ id: 'p1', label: 'Old pin' }], camera: { zoom: 1 } });
    binding.onLocalChange(scene.elements, {});
    expect(legacy.has('customData')).toBe(true);
    scene.edit('m1', { customData: { kind: 'model3d', pins: [{ id: 'p1', label: 'Old pin' }], camera: { zoom: 3 } } });
    binding.onLocalChange(scene.elements, {});
    expect(legacy.has('customData')).toBe(false);
    expect(legacy.get('customData.camera')).toEqual({ zoom: 3 });
    expect(legacy.get('customData.pins')).toEqual([{ id: 'p1', label: 'Old pin' }]);
    expect(legacy.get('customData.kind')).toBe('model3d');
  });

  it('with a scheduler, many remote updates become one scene update and nothing is lost', () => {
    const a = client();
    const docB = new Y.Doc();
    const sceneB = new FakeScene();
    const queued: (() => void)[] = [];
    const bindingB = new ExcalidrawYjsBinding(docB, sceneB, (flush) => queued.push(flush));
    link(a.doc, docB);
    for (let i = 0; i < 25; i++) {
      a.scene.add(rect(`r${i}`, { index: `a${String(i).padStart(3, '0')}` }));
      a.change();
    }
    expect(sceneB.replaceCalls).toBe(0);
    expect(queued).toHaveLength(1);
    queued.shift()!();
    expect(sceneB.replaceCalls).toBe(1);
    expect(sceneB.elements).toHaveLength(25);
    // A local edit made while remote changes are still queued is written, then the remote change lands on top.
    sceneB.edit('r0', { x: 42 });
    a.scene.edit('r0', { strokeColor: '#0a0' });
    a.change();
    bindingB.onLocalChange(sceneB.elements, {});
    queued.shift()!();
    const r0 = sceneB.elements.find((e) => e.id === 'r0')!;
    expect(r0.x).toBe(42);
    expect(r0.strokeColor).toBe('#0a0');
    expect(a.scene.elements.find((e) => e.id === 'r0')!.x).toBe(42);
  });

  it('loads existing content when created on a populated doc', () => {
    const a = client();
    a.scene.add(rect('r1'));
    a.change();
    const doc2 = new Y.Doc();
    Y.applyUpdate(doc2, Y.encodeStateAsUpdate(a.doc));
    const scene2 = new FakeScene();
    new ExcalidrawYjsBinding(doc2, scene2);
    expect(scene2.elements.map((e) => e.id)).toEqual(['r1']);
  });

  it('keeps a 2,000-element board within the 2 MB document budget', () => {
    const a = client();
    for (let i = 0; i < 1600; i++) {
      a.scene.add(rect(`r${i}`, { index: `a${String(i).padStart(5, '0')}`, x: i * 3, y: i * 2, angle: 0, opacity: 100,
        backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 0,
        groupIds: [], frameId: null, roundness: { type: 3 }, seed: i, boundElements: null, link: null, locked: false }));
    }
    for (let i = 0; i < 400; i++) {
      const points = Array.from({ length: 60 }, (_, k) => [k * 2.5, Math.round(Math.sin(k / 4) * 400) / 10]);
      a.scene.add(rect(`f${i}`, { type: 'freedraw', index: `b${String(i).padStart(5, '0')}`, points, pressures: [],
        simulatePressure: true, seed: i, groupIds: [], frameId: null }));
    }
    a.change();
    for (let i = 0; i < 1600; i += 2) a.scene.edit(`r${i}`, { x: i * 3 + 40, y: i * 2 + 25 });
    a.change();
    const bytes = Y.encodeStateAsUpdate(a.doc).byteLength;
    expect(a.doc.getMap('elements').size).toBe(2000);
    expect(bytes).toBeLessThan(2 * 1024 * 1024);
    const fresh = new Y.Doc();
    const started = performance.now();
    Y.applyUpdate(fresh, Y.encodeStateAsUpdate(a.doc));
    const scene2 = new FakeScene();
    new ExcalidrawYjsBinding(fresh, scene2);
    expect(scene2.elements).toHaveLength(2000);
    expect(performance.now() - started).toBeLessThan(500);
    console.info(`2,000 elements: ${(bytes / 1024).toFixed(0)} KB, loaded in ${(performance.now() - started).toFixed(0)} ms`);
  });
});
