import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider';
import type { Server } from '@hocuspocus/server';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import * as Y from 'yjs';
import { createServer } from '../src/index.js';
import { docNameFor } from '../src/protocol.js';
import { startFakeBackend } from './fakeBackend.js';

const SECRET = 'test-internal-secret-123';
const ORG = randomUUID();
let backend: Awaited<ReturnType<typeof startFakeBackend>>;
let server: Server;
let port: number;
const open: HocuspocusProvider[] = [];

const waitFor = async (cond: () => boolean, ms = 4000) => {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > ms) throw new Error('timeout waiting for condition');
    await new Promise((r) => setTimeout(r, 20));
  }
};

function connect(boardId: string, token: string) {
  const doc = new Y.Doc();
  const messages: any[] = [];
  let failed = false;
  let reason = '';
  const ws = new HocuspocusProviderWebsocket({ url: `ws://127.0.0.1:${port}`, WebSocketPolyfill: WebSocket, maxAttempts: 1 });
  const provider = new HocuspocusProvider({
    websocketProvider: ws, name: docNameFor(boardId), document: doc, token,
    onStateless: ({ payload }) => messages.push(JSON.parse(payload)),
    onAuthenticationFailed: (d) => {
      failed = true;
      reason = d.reason;
    },
  });
  provider.attach();
  open.push(provider);
  return { doc, provider, messages, isFailed: () => failed, reason: () => reason };
}

function newBoard() {
  const id = randomUUID();
  backend.boards.set(id, { orgId: ORG, updates: [], versions: [] });
  return id;
}

beforeAll(async () => {
  backend = await startFakeBackend(SECRET);
  server = createServer({ port: 0, host: '127.0.0.1', backendUrl: backend.url, internalSecret: SECRET, storeDebounceMs: 30,
    storeMaxDebounceMs: 100, retryFailedEveryMs: 100, backendTimeoutMs: 2000,
    limits: { maxMessageBytes: 200_000, maxDocBytes: 400_000 } });
  await server.listen();
  port = server.address.port;
});

afterEach(() => {
  while (open.length) open.pop()!.destroy();
  backend.setDown(false);
  backend.setAppendDelay(0);
  backend.setMaxUpdateBytes(Number.MAX_SAFE_INTEGER);
});

afterAll(async () => {
  await server.destroy();
  await backend.close();
});

describe('medraw sync server', () => {
  it('stores edits as deltas, acks "saved" and reloads them', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    a.doc.getMap('elements').set('e1', 'hello');
    await waitFor(() => a.messages.some((m) => m.type === 'saved'));
    a.doc.getMap('elements').set('e2', 'world');
    await waitFor(() => backend.boards.get(board)!.updates.length === 2);
    expect(backend.boards.get(board)!.updates.every((u) => u.userId === 'u1')).toBe(true);

    const saved = a.messages.filter((m) => m.type === 'saved').at(-1);
    const savedSv = Y.decodeStateVector(Buffer.from(saved.sv, 'base64'));
    expect(savedSv.get(a.doc.clientID)).toBeGreaterThan(0);

    a.provider.destroy();
    await new Promise((r) => setTimeout(r, 200));
    const b = connect(board, 'u2:editor');
    await waitFor(() => b.provider.isSynced);
    expect(b.doc.getMap('elements').get('e1')).toBe('hello');
    expect(b.doc.getMap('elements').get('e2')).toBe('world');
  });

  it('drops edits from a viewer connection (P1)', async () => {
    const board = newBoard();
    const editor = connect(board, 'u1:editor');
    const viewer = connect(board, 'u2:viewer');
    await waitFor(() => editor.provider.isSynced && viewer.provider.isSynced);
    expect(viewer.messages.find((m) => m.type === 'hello')?.readOnly).toBe(true);
    viewer.doc.getMap('elements').set('evil', 1);
    editor.doc.getMap('elements').set('good', 1);
    await waitFor(() => viewer.doc.getMap('elements').has('good'));
    await new Promise((r) => setTimeout(r, 200));
    expect(editor.doc.getMap('elements').has('evil')).toBe(false);
    const reloaded = new Y.Doc();
    backend.boards.get(board)!.updates.forEach((u) => Y.applyUpdate(reloaded, Buffer.from(u.update, 'base64')));
    expect(reloaded.getMap('elements').has('evil')).toBe(false);
  });

  it('refuses unknown tokens', async () => {
    const board = newBoard();
    const c = connect(board, 'u9:none');
    await waitFor(() => c.isFailed());
    expect(c.reason()).toBe('forbidden');
  });

  it('says "unavailable", not "forbidden", when the backend cannot be reached at connect', async () => {
    const board = newBoard();
    backend.setDown(true);
    const c = connect(board, 'u1:editor');
    await waitFor(() => c.isFailed());
    expect(c.reason()).toBe('unavailable');
    backend.setDown(false);
    await c.provider.authenticate();
    await waitFor(() => c.provider.isSynced);
  });

  it('keeps changes and retries when the backend is down (N5)', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    backend.setDown(true);
    a.doc.getMap('elements').set('k', 'v');
    await waitFor(() => a.messages.some((m) => m.type === 'save-failed'));
    expect(a.messages.some((m) => m.type === 'saved')).toBe(false);
    backend.setDown(false);
    await waitFor(() => a.messages.some((m) => m.type === 'saved'), 3000);
    expect(backend.boards.get(board)!.updates.length).toBe(1);
  });

  it('does not drop unstored edits when the last client leaves while the backend is down', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    backend.setDown(true);
    a.doc.getMap('elements').set('precious', 1);
    await waitFor(() => a.messages.some((m) => m.type === 'save-failed'));
    a.provider.destroy();
    await new Promise((r) => setTimeout(r, 300));
    expect(server.hocuspocus.getDocumentsCount()).toBeGreaterThan(0);
    backend.setDown(false);
    await waitFor(() => backend.boards.get(board)!.updates.length === 1, 3000);
    const stored = new Y.Doc();
    Y.applyUpdate(stored, Buffer.from(backend.boards.get(board)!.updates[0]!.update, 'base64'));
    expect(stored.getMap('elements').get('precious')).toBe(1);
  });

  it('stops retrying and tells clients when the board was deleted (P5)', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    backend.deleteBoard(board);
    a.doc.getMap('elements').set('late', 1);
    await waitFor(() => a.messages.some((m) => m.type === 'board-gone'));
    expect(a.messages.some((m) => m.type === 'save-failed')).toBe(false);
    a.provider.destroy();
    await waitFor(() => !server.hocuspocus.documents.has(docNameFor(board)), 3000);
  });

  it('tells everyone at once when the backend reports the board deleted, and ignores callers without the secret (P5)', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    const b = connect(board, 'u2:viewer');
    await waitFor(() => a.provider.isSynced && b.provider.isSynced);
    const gone = (secret: string, id = board, method = 'POST') =>
      fetch(`http://127.0.0.1:${port}/internal/boards/${id}/gone`, { method, headers: { 'X-Internal-Secret': secret } });

    expect((await gone('wrong-secret')).status).toBe(404);
    expect((await gone(SECRET, board, 'GET')).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${port}/internal/anything`, { headers: { 'X-Internal-Secret': SECRET } })).status).toBe(404);
    await new Promise((r) => setTimeout(r, 150));
    expect(a.messages.some((m) => m.type === 'board-gone')).toBe(false);

    backend.deleteBoard(board);
    expect((await gone(SECRET)).status).toBe(204);
    await waitFor(() => a.messages.some((m) => m.type === 'board-gone') && b.messages.some((m) => m.type === 'board-gone'));
    // A board nobody has open, or one that never existed, is still a quiet success.
    expect((await gone(SECRET, randomUUID())).status).toBe(204);
    const before = backend.boards.get(board)!.updates.length;
    a.provider.destroy();
    b.provider.destroy();
    await waitFor(() => !server.hocuspocus.documents.has(docNameFor(board)), 3000);
    expect(backend.boards.get(board)!.updates.length).toBe(before);
  });

  it('passes the backend schema version to clients (N8)', async () => {
    const board = newBoard();
    backend.setSchemaVersion(7);
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.messages.some((m) => m.type === 'hello'));
    expect(a.messages.find((m) => m.type === 'hello').schemaVersion).toBe(7);
    backend.setSchemaVersion(1);
  });

  it('writes a snapshot that exactly covers the stored log when compaction is due', async () => {
    const board = newBoard();
    backend.setCompactEvery(3);
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    for (let i = 0; i < 3; i++) {
      a.doc.getMap('elements').set(`k${i}`, i);
      await waitFor(() => backend.boards.get(board)!.updates.length === i + 1);
    }
    await waitFor(() => backend.boards.get(board)!.versions.length === 1);
    const v = backend.boards.get(board)!.versions[0]!;
    expect(v.uptoSeq).toBe(3);
    const snap = new Y.Doc();
    Y.applyUpdate(snap, Buffer.from(v.snapshot, 'base64'));
    expect(snap.getMap('elements').toJSON()).toEqual({ k0: 0, k1: 1, k2: 2 });
    backend.setCompactEvery(1000);
  });

  it('defers a snapshot when the board changed during the save, so snapshot and sequence always match', async () => {
    const board = newBoard();
    backend.setCompactEvery(2);
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    a.doc.getMap('elements').set('k1', 1);
    await waitFor(() => backend.boards.get(board)!.updates.length === 1);
    backend.setAppendDelay(250);
    a.doc.getMap('elements').set('k2', 2);
    await new Promise((r) => setTimeout(r, 160));
    a.doc.getMap('elements').set('k3', 3);
    await waitFor(() => backend.boards.get(board)!.versions.length === 1, 5000);
    backend.setAppendDelay(0);
    const v = backend.boards.get(board)!.versions[0]!;
    const snap = new Y.Doc();
    Y.applyUpdate(snap, Buffer.from(v.snapshot, 'base64'));
    const log = new Y.Doc();
    backend.boards.get(board)!.updates.filter((u) => u.seq <= v.uptoSeq).forEach((u) => Y.applyUpdate(log, Buffer.from(u.update, 'base64')));
    expect(snap.getMap('elements').toJSON()).toEqual(log.getMap('elements').toJSON());
    expect(snap.getMap('elements').toJSON()).toEqual({ k1: 1, k2: 2, k3: 3 });
    backend.setCompactEvery(1000);
  });

  it('freezes a board at its size limit: everyone is told, nothing more is stored, no retry storm', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    const b = connect(board, 'u2:editor');
    await waitFor(() => a.provider.isSynced && b.provider.isSynced);
    for (let i = 0; i < 5; i++) a.doc.getMap('elements').set(`big${i}`, 'x'.repeat(100_000));
    await waitFor(() => a.messages.some((m) => m.type === 'board-full') && b.messages.some((m) => m.type === 'board-full'), 5000);
    // What was already accepted when the limit was hit is still stored; only later changes are refused.
    await new Promise((r) => setTimeout(r, 400));
    const storedBefore = backend.boards.get(board)!.updates.length;
    expect(storedBefore).toBeGreaterThan(0);
    b.doc.getMap('elements').set('after-full', 1);
    await new Promise((r) => setTimeout(r, 500));
    expect(a.doc.getMap('elements').has('after-full')).toBe(false);
    expect(backend.boards.get(board)!.updates.length).toBe(storedBefore);
    // Someone joining later is told as well, and is read-only from the start.
    const c = connect(board, 'u3:editor');
    await waitFor(() => c.messages.some((m) => m.type === 'board-full'));
  });

  it('stops retrying when the backend refuses a write as too large', async () => {
    const board = newBoard();
    backend.setMaxUpdateBytes(50);
    const a = connect(board, 'u1:editor');
    await waitFor(() => a.provider.isSynced);
    a.doc.getMap('elements').set('k', 'y'.repeat(500));
    await waitFor(() => a.messages.some((m) => m.type === 'board-full'));
    await new Promise((r) => setTimeout(r, 400));
    expect(a.messages.filter((m) => m.type === 'save-failed')).toHaveLength(0);
    backend.setMaxUpdateBytes(Number.MAX_SAFE_INTEGER);
  });

  it('does not relay an oversized presence state to other clients', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    const b = connect(board, 'u2:editor');
    await waitFor(() => a.provider.isSynced && b.provider.isSynced);
    a.provider.awareness!.setLocalStateField('user', { name: 'x', color: 1 });
    await waitFor(() => [...b.provider.awareness!.getStates().values()].some((s) => s.user?.id === 'u1'));
    a.provider.awareness!.setLocalStateField('ghost', { rev: 1, fields: { points: 'p'.repeat(300_000) } });
    await new Promise((r) => setTimeout(r, 400));
    const seen = [...b.provider.awareness!.getStates().values()].find((s) => s.user?.id === 'u1');
    expect(seen?.ghost).toBeUndefined();
  });

  it('overwrites the name a client claims in presence', async () => {
    const board = newBoard();
    const a = connect(board, 'u1:editor');
    const b = connect(board, 'u2:editor');
    await waitFor(() => a.provider.isSynced && b.provider.isSynced);
    a.provider.awareness!.setLocalStateField('user', { name: 'Dr. Impostor', color: 3 });
    await waitFor(() => [...b.provider.awareness!.getStates().values()].some((s) => s.user?.id === 'u1'));
    const seen = [...b.provider.awareness!.getStates().values()].find((s) => s.user?.id === 'u1');
    expect(seen!.user.name).toBe('User u1');
    expect(seen!.user.color).toBe(3);
  });
});
