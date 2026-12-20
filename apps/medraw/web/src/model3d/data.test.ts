import { describe, expect, it } from 'vitest';
import { DEFAULT_CAMERA, isGlb, isModelLink, modelLink, newModelData, parseModelData, sameCamera, toCustomData, withCamera, withHidden, withoutPin, withPin } from './data';

const pin = (id: string, label = 'Left ventricle') => ({ id, point: [0.1, 0.2, 0.3] as [number, number, number], label, authorId: 'u1' });

describe('model3d data', () => {
  it('only accepts medraw model links, never outside embeds', () => {
    expect(isModelLink(modelLink('builtin:heart'))).toBe(true);
    expect(isModelLink(modelLink('asset:0a000000-0000-4000-8000-000000000001'))).toBe(true);
    expect(isModelLink('https://www.youtube.com/watch?v=abc')).toBe(false);
    expect(isModelLink('medraw-model3d:https://evil.example/x.glb')).toBe(false);
    expect(isModelLink(null)).toBe(false);
  });

  it('round-trips well-formed data and keeps pins when the camera changes', () => {
    let data = newModelData('builtin:heart', 'Heart');
    data = withPin(data, pin('p1'));
    data = withCamera(data, { position: [1.123456, 2, 3], target: [0, 0, 0], zoom: 1.5 });
    const parsed = parseModelData(JSON.parse(JSON.stringify(data)))!;
    expect(parsed.pins).toHaveLength(1);
    expect(parsed.pins[0].point).toEqual([0.1, 0.2, 0.3]);
    expect(parsed.camera.position[0]).toBe(1.1235);
    expect(parsed.camera.zoom).toBe(1.5);
  });

  it('rejects or repairs malformed data from other clients', () => {
    expect(parseModelData(null)).toBeNull();
    expect(parseModelData({ kind: 'model3d', modelId: 'http://x' })).toBeNull();
    expect(parseModelData({ kind: 'other', modelId: 'builtin:heart' })).toBeNull();
    const repaired = parseModelData({
      kind: 'model3d', modelId: 'builtin:heart', title: 'x'.repeat(500),
      camera: { position: [NaN, 0, 0], target: [0, 0, 0], zoom: 'big' },
      pins: [pin('a'), pin('a'), { id: 'b', point: [1, 2], label: 'bad point' }, { id: 'c', point: [1, 2, 3], label: '   ' },
        { id: 'd', point: [1, 2, 3], label: 'ok\u0000\nlabel' }],
    })!;
    expect(repaired.camera).toEqual(DEFAULT_CAMERA);
    expect(repaired.title.length).toBe(80);
    expect(repaired.pins.map((p) => p.id)).toEqual(['a', 'd']);
    expect(repaired.pins[1].label).toBe('ok label');
  });

  it('caps the number of pins and ignores duplicates and empty labels', () => {
    let data = newModelData('builtin:knee', 'Knee');
    for (let i = 0; i < 130; i++) data = withPin(data, pin(`p${i}`));
    expect(data.pins).toHaveLength(100);
    const again = withPin(newModelData('builtin:knee', 'Knee'), pin('x', '  '));
    expect(again.pins).toHaveLength(0);
    expect(withoutPin(data, 'p5').pins.some((p) => p.id === 'p5')).toBe(false);
  });

  it('keeps hidden structures and the licence credit, and sanitises both', () => {
    let data = newModelData('builtin:heart', 'Heart', 'BodyParts3D, © DBCLS, CC BY 4.0');
    data = withHidden(data, ['Left ventricle', 'Aorta', 'Aorta', '']);
    expect(data.hidden).toEqual(['Aorta', 'Left ventricle']);
    expect(withHidden(data, ['Left ventricle', 'Aorta'])).toBe(data);
    data = withCamera(withPin(data, pin('p1')), DEFAULT_CAMERA);
    const parsed = parseModelData(JSON.parse(JSON.stringify(data)))!;
    expect(parsed.hidden).toEqual(['Aorta', 'Left ventricle']);
    expect(parsed.credit).toBe('BodyParts3D, © DBCLS, CC BY 4.0');
    const dirty = parseModelData({ kind: 'model3d', modelId: 'builtin:heart', hidden: ['ok', 5, 'x'.repeat(500), 'ok'], credit: 'a\u0000b'.repeat(200) })!;
    expect(dirty.hidden).toEqual(['ok']);
    expect(dirty.credit.length).toBeLessThanOrEqual(300);
    expect(parseModelData({ kind: 'model3d', modelId: 'builtin:knee' })!.hidden).toEqual([]);
  });

  it('stores each pin under its own key and still reads the older list form', () => {
    let data = withPin(withPin(newModelData('builtin:heart', 'Heart'), pin('b', 'Aorta')), pin('a', 'Left ventricle'));
    const stored = toCustomData(data);
    expect(Object.keys(stored).filter((k) => k.startsWith('pin:')).sort()).toEqual(['pin:a', 'pin:b']);
    expect(stored).not.toHaveProperty('pins');
    const back = parseModelData(JSON.parse(JSON.stringify(stored)))!;
    expect(back.pins.map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(back.pins.find((p) => p.id === 'b')!.label).toBe('Aorta');
    data = withoutPin(back, 'a');
    expect(toCustomData(data)).not.toHaveProperty('pin:a');
    const mixed = parseModelData({ kind: 'model3d', modelId: 'builtin:heart', pins: [pin('old')], 'pin:new': { point: [1, 2, 3], label: 'New' } })!;
    expect(mixed.pins.map((p) => p.id).sort()).toEqual(['new', 'old']);
  });

  it('compares cameras with a tolerance', () => {
    expect(sameCamera(DEFAULT_CAMERA, { ...DEFAULT_CAMERA, zoom: 1.0004 })).toBe(true);
    expect(sameCamera(DEFAULT_CAMERA, { ...DEFAULT_CAMERA, position: [0, 0.4, 3.4] })).toBe(false);
  });

  it('recognises a binary glTF header', () => {
    const buf = new ArrayBuffer(24);
    const view = new DataView(buf);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, 24, true);
    expect(isGlb(buf)).toBe(true);
    view.setUint32(8, 25, true);
    expect(isGlb(buf)).toBe(false);
    expect(isGlb(new TextEncoder().encode('not a model at all, sorry').buffer as ArrayBuffer)).toBe(false);
  });
});
