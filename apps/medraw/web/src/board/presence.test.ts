import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from 'y-protocols/awareness';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { Presence, type Person, type View } from './presence';

function relay(from: Awareness, to: Awareness) {
  from.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }) =>
    applyAwarenessUpdate(to, encodeAwarenessUpdate(from, [...added, ...updated, ...removed]), 'relay'));
}

describe('Presence: present and follow', () => {
  it('shares the presenter flag and the latest view with everyone else', () => {
    const a = new Awareness(new Y.Doc());
    const b = new Awareness(new Y.Doc());
    relay(a, b);
    relay(b, a);
    let seenByB: { people: Person[]; views: Map<string, View> } = { people: [], views: new Map() };
    const kavya = new Presence(a, { id: 'u-kavya', name: 'Kavya' }, () => {});
    new Presence(b, { id: 'u-arun', name: 'Arun' }, (_c, people, _t, views) => {
      seenByB = { people, views };
    });

    kavya.setPresenting(true);
    kavya.setView({ cx: 120, cy: -40, zoom: 1.5 });

    const presenter = seenByB.people.find((p) => p.id === 'u-kavya');
    expect(presenter?.presenting).toBe(true);
    expect(seenByB.people.find((p) => p.isMe)?.presenting).toBe(false);
    expect(seenByB.views.get('u-kavya')).toEqual({ cx: 120, cy: -40, zoom: 1.5 });

    kavya.setPresenting(false);
    expect(seenByB.people.find((p) => p.id === 'u-kavya')?.presenting).toBe(false);
  });
});
