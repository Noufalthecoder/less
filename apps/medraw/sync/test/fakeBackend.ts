import http from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeBoard {
  orgId: string;
  updates: { seq: number; update: string; userId: string | null }[];
  versions: { uptoSeq: number; snapshot: string }[];
}

/** In-memory stand-in for the Spring /internal/sync API. Tokens are "<userId>:<access>". */
export async function startFakeBackend(secret: string) {
  const boards = new Map<string, FakeBoard>();
  let down = false;
  let compactEvery = 1000;
  let schemaVersion = 1;
  const deleted = new Set<string>();
  let appendDelayMs = 0;
  let maxUpdateBytes = Number.MAX_SAFE_INTEGER;
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks);
      const body = raw.toString('utf8');
      const query = new URL(req.url ?? '', 'http://x').searchParams;
      const send = (status: number, json?: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(json === undefined ? '' : JSON.stringify(json));
      };
      if (down) return send(503);
      if (req.headers['x-internal-secret'] !== secret) return send(403);
      const url = req.url ?? '';
      if (url === '/internal/sync/authorize') {
        const { token, boardId } = JSON.parse(body);
        const [userId, access] = String(token).split(':');
        const board = boards.get(boardId);
        if (!board || !userId || !access || access === 'none') return send(403);
        return send(200, { userId, orgId: board.orgId, displayName: `User ${userId}`, access,
          readOnly: access === 'viewer' || access === 'commenter', clientSchemaVersion: schemaVersion });
      }
      const m = url.split('?')[0]!.match(/^\/internal\/sync\/boards\/([^/]+)\/(state|updates|versions)$/);
      const board = m ? boards.get(m[1]!) : undefined;
      if (!m || !board || req.headers['x-org-id'] !== board.orgId) return send(404);
      if (m[2] === 'state') {
        const v = board.versions.at(-1);
        const from = v?.uptoSeq ?? 0;
        return send(200, { snapshot: v?.snapshot ?? null, uptoSeq: from,
          updates: board.updates.filter((u) => u.seq > from), lastSeq: board.updates.length });
      }
      if (m[2] === 'updates') {
        if (deleted.has(m[1]!)) return send(404);
        if (req.headers['content-type'] !== 'application/octet-stream') return send(415);
        if (raw.length > maxUpdateBytes) return send(413);
        const update = raw.toString('base64');
        const userId = query.get('userId');
        const seq = board.updates.length + 1;
        board.updates.push({ seq, update, userId });
        const base = board.versions.at(-1)?.uptoSeq ?? 0;
        const reply = () => send(200, { seq, compactionDue: seq - base >= compactEvery });
        return appendDelayMs > 0 ? void setTimeout(reply, appendDelayMs) : reply();
      }
      board.versions.push({ uptoSeq: Number(query.get('uptoSeq')), snapshot: raw.toString('base64') });
      return send(200, { id: 'v', versionNo: board.versions.length, created: true });
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    boards,
    setDown: (v: boolean) => (down = v),
    setCompactEvery: (n: number) => (compactEvery = n),
    deleteBoard: (id: string) => deleted.add(id),
    setAppendDelay: (ms: number) => (appendDelayMs = ms),
    setMaxUpdateBytes: (n: number) => (maxUpdateBytes = n),
    setSchemaVersion: (n: number) => (schemaVersion = n),
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}
