// Headless load test against the running local stack: N editors + M viewers on one board.
// Usage: npm run load-test -- [editors=20] [viewers=200] [seconds=15]
import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider';
import WebSocket from 'ws';
import * as Y from 'yjs';
import { docNameFor } from '../src/protocol.js';

const [editors = 20, viewers = 200, seconds = 15] = process.argv.slice(2).map(Number);
const API = process.env.MEDRAW_BACKEND_URL ?? 'http://localhost:8080';
// MEDRAW_SYNC_URL lets the test go through a reverse proxy, e.g. ws://localhost:8088/sync
const SYNC = process.env.MEDRAW_SYNC_URL ?? `ws://127.0.0.1:${process.env.MEDRAW_SYNC_PORT ?? 1234}`;

async function post<T>(path: string, body: unknown, token?: string): Promise<T> {
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return (await res.json()) as T;
}

interface Client {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  socket: HocuspocusProviderWebsocket;
}

function connect(boardId: string, token: string): Promise<Client> {
  return new Promise((resolvePromise, reject) => {
    const doc = new Y.Doc();
    const socket = new HocuspocusProviderWebsocket({ url: SYNC, WebSocketPolyfill: WebSocket });
    const provider = new HocuspocusProvider({
      websocketProvider: socket, name: docNameFor(boardId), document: doc, token,
      onSynced: () => resolvePromise({ doc, provider, socket }),
      onAuthenticationFailed: ({ reason }) => reject(new Error(`auth failed: ${reason}`)),
    });
    provider.attach();
  });
}

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * p) / 100))] ?? 0;

const guest = await post<{ session: { accessToken: string } }>('/api/auth/guest', { displayName: 'Load test' });
const token = guest.session.accessToken;
const board = await post<{ id: string }>('/api/boards', { title: `Load test ${editors}e/${viewers}v` }, token);
console.log(`board ${board.id}: connecting ${editors} editors + ${viewers} viewers…`);

const t0 = Date.now();
const all: Client[] = [];
for (let i = 0; i < editors + viewers; i += 25) {
  const batch = Array.from({ length: Math.min(25, editors + viewers - i) }, () => connect(board.id, token));
  all.push(...(await Promise.all(batch)));
}
console.log(`all connected and synced in ${Date.now() - t0} ms`);

const editorClients = all.slice(0, editors);
const viewerClients = all.slice(editors);
const latencies: number[] = [];
let received = 0;
for (const v of viewerClients) {
  v.doc.getMap('elements').observe((e) => {
    for (const key of e.keysChanged) {
      const el = v.doc.getMap('elements').get(key) as Y.Map<unknown> | undefined;
      const sentAt = el?.get('sentAt');
      if (typeof sentAt === 'number') {
        latencies.push(Date.now() - sentAt);
        received++;
      }
    }
  });
}

let sent = 0;
const timers = editorClients.map((c, i) =>
  setInterval(() => {
    const id = `e${i}-${sent++}`;
    c.doc.transact(() => {
      const m = new Y.Map<unknown>();
      m.set('id', id);
      m.set('type', 'rectangle');
      m.set('x', Math.random() * 2000);
      m.set('y', Math.random() * 2000);
      m.set('width', 120);
      m.set('height', 80);
      m.set('strokeColor', '#0F1B2D');
      m.set('sentAt', Date.now());
      c.doc.getMap('elements').set(id, m);
    });
  }, 500),
);

await new Promise((r) => setTimeout(r, seconds * 1000));
timers.forEach(clearInterval);
await new Promise((r) => setTimeout(r, 2000));

latencies.sort((a, b) => a - b);
const expected = sent * viewerClients.length;
const docBytes = Y.encodeStateAsUpdate(all[0]!.doc).byteLength;
const converged = all.every((c) => c.doc.getMap('elements').size === sent);
console.log(JSON.stringify({
  editors, viewers, seconds, elementsWritten: sent,
  deliveries: received, expectedDeliveries: expected,
  latencyMs: { p50: pct(latencies, 50), p95: pct(latencies, 95), p99: pct(latencies, 99), max: latencies.at(-1) ?? 0 },
  docKb: Math.round(docBytes / 1024), allClientsConverged: converged,
}, null, 2));

await fetch(`${API}/api/boards/${board.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
all.forEach((c) => {
  c.provider.destroy();
  c.socket.destroy();
});
const ok = converged && received === expected && pct(latencies, 95) < 300;
console.log(ok ? 'PASS: converged, nothing dropped, p95 < 300 ms' : 'FAIL: see numbers above');
process.exit(ok ? 0 : 1);
