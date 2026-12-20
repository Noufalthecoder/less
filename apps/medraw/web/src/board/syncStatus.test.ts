import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { bytesToBase64 } from '../sync/protocol';
import { encodeStateVectorMap, SyncStatusTracker, type StatusStorage } from './syncStatus';

const LOCAL = { local: true };
const memory = (): StatusStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const svOf = (doc: Y.Doc) => bytesToBase64(Y.encodeStateVector(doc));
const edit = (doc: Y.Doc, key: string) => doc.transact(() => doc.getMap('elements').set(key, 1), LOCAL);

function setup(storage = memory(), doc = new Y.Doc()) {
  let now = 1000;
  const tracker = new SyncStatusTracker(doc, 'k', (o) => o === LOCAL, storage, () => now);
  return { doc, tracker, storage, tick: (ms: number) => (now += ms) };
}

describe('SyncStatusTracker', () => {
  it('encodes state vectors exactly like Yjs', () => {
    const doc = new Y.Doc();
    edit(doc, 'a');
    const sv = Y.decodeStateVector(Y.encodeStateVector(doc));
    expect(Y.decodeStateVector(encodeStateVectorMap(sv))).toEqual(sv);
  });

  it('shows saved only after the server confirms the local state', () => {
    const { doc, tracker } = setup();
    tracker.setConnected(true);
    expect(tracker.current().kind).toBe('saved');
    edit(doc, 'a');
    expect(tracker.current()).toEqual({ kind: 'saving', unsent: 1 });
    const confirmed = svOf(doc);
    edit(doc, 'b');
    tracker.markSaved(confirmed);
    expect(tracker.current().kind).toBe('saving');
    tracker.markSaved(svOf(doc));
    expect(tracker.current()).toEqual({ kind: 'saved', unsent: 0 });
  });

  it('counts unsent changes while offline and clears them after reconnect + ack', () => {
    const { doc, tracker } = setup();
    tracker.setConnected(true);
    tracker.setConnected(false);
    edit(doc, 'a');
    edit(doc, 'b');
    edit(doc, 'c');
    expect(tracker.current()).toEqual({ kind: 'offline', unsent: 3 });
    tracker.setConnected(true);
    expect(tracker.current().kind).toBe('saving');
    tracker.markSaved(svOf(doc));
    expect(tracker.current()).toEqual({ kind: 'saved', unsent: 0 });
  });

  it('turns into "not saved yet" when the server cannot store (N5)', () => {
    const { doc, tracker, tick } = setup();
    tracker.setConnected(true);
    edit(doc, 'a');
    tracker.markSaveFailed();
    expect(tracker.current().kind).toBe('not-saved');
    tracker.markSaved(svOf(doc));
    expect(tracker.current().kind).toBe('saved');
    edit(doc, 'b');
    tick(6000);
    expect(tracker.current().kind).toBe('not-saved');
  });

  it('ignores remote updates when counting unsent changes', () => {
    const { doc, tracker } = setup();
    tracker.setConnected(true);
    const other = new Y.Doc();
    other.getMap('elements').set('x', 1);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(other), 'remote');
    expect(tracker.current()).toEqual({ kind: 'saving', unsent: 1 });
    tracker.markSaved(svOf(doc));
    expect(tracker.current().kind).toBe('saved');
  });

  it('remembers unsent work across a reload while offline', () => {
    const first = setup();
    first.tracker.setConnected(true);
    first.tracker.markSaved(svOf(first.doc));
    first.tracker.setConnected(false);
    edit(first.doc, 'a');
    edit(first.doc, 'b');
    const reloadedDoc = new Y.Doc();
    Y.applyUpdate(reloadedDoc, Y.encodeStateAsUpdate(first.doc), 'indexeddb');
    const second = setup(first.storage, reloadedDoc);
    expect(second.tracker.current()).toEqual({ kind: 'offline', unsent: 2 });
  });

  it('goes offline as soon as the browser says so, before the socket notices', () => {
    const { doc, tracker } = setup();
    tracker.setConnected(true);
    tracker.setBrowserOnline(false);
    edit(doc, 'a');
    expect(tracker.current()).toEqual({ kind: 'offline', unsent: 1 });
    tracker.setBrowserOnline(true);
    expect(tracker.current().kind).toBe('saving');
  });

  it('reports read-only regardless of connection', () => {
    const { tracker } = setup();
    tracker.setReadOnly(true);
    expect(tracker.current().kind).toBe('read-only');
  });
});
