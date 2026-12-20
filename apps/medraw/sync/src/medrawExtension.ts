import type {
  Document,
  Extension,
  Hocuspocus,
  beforeHandleAwarenessPayload,
  connectedPayload,
  onAuthenticatePayload,
  onChangePayload,
  onLoadDocumentPayload,
  onRequestPayload,
  onStoreDocumentPayload,
  afterUnloadDocumentPayload,
} from '@hocuspocus/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import * as Y from 'yjs';
import { BackendClient, BackendError, type BoardAccess } from './backend.js';
import { boardIdFrom, docNameFor, type ServerMessage } from './protocol.js';

export interface ConnContext {
  userId: string;
  orgId: string;
  displayName: string;
  access: BoardAccess;
  boardId: string;
  /** Lowest client schema the backend accepts; older clients go read-only (N8). */
  schemaVersion: number;
}

interface DocMeta {
  orgId: string;
  boardId: string;
  /** State vector of everything the backend has confirmed. */
  storedSv: Uint8Array;
  /** Encoded delete set at that point; pure deletions do not move the state vector. */
  storedDs: Uint8Array;
  lastSeq: number;
  /** Users whose changes are waiting to be stored (one user → attributed, several → NULL). */
  pendingUsers: Set<string>;
  failedPayload: onStoreDocumentPayload<ConnContext> | null;
  /** The backend asked for a snapshot but the document had moved on; the next store carries it. */
  snapshotDue: boolean;
  /** A snapshot is being written; no second one is started meanwhile. */
  snapshotInFlight: boolean;
  /** Upper estimate of the document size (loaded bytes + every delta since). Checked exactly only when it nears the limit. */
  estimatedBytes: number;
  /** The board hit its size limit: connections are read-only and nothing more is stored. */
  full: boolean;
  /** The board was deleted: everyone has been told and nothing more is sent to the backend. */
  gone: boolean;
}

const LOAD_ORIGIN = 'medraw-load';
/** Live ink is thinned to 400 points by clients (about 15 KB); this leaves generous room. */
const MAX_PRESENCE_CHARS = 128 * 1024;

export interface SyncLimits {
  /** One sync message. A 2,000-element paste is about 1 MB; nothing legitimate comes close. */
  maxMessageBytes: number;
  /** Whole board. The product budget is 2 MB; beyond this the board stops accepting changes. */
  maxDocBytes: number;
}

export const DEFAULT_LIMITS: SyncLimits = { maxMessageBytes: 4 * 1024 * 1024, maxDocBytes: 16 * 1024 * 1024 };

/** Hocuspocus forwards `reason` to the client: "forbidden" is final, "unavailable" means retry. */
export class SyncRefusal extends Error {
  constructor(readonly reason: 'forbidden' | 'unavailable') {
    super(reason);
  }
}
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');

function sameSv(a: Uint8Array, b: Uint8Array): boolean {
  const x = Y.decodeStateVector(a);
  const y = Y.decodeStateVector(b);
  if (x.size !== y.size) return false;
  for (const [client, clock] of x) if (y.get(client) !== clock) return false;
  return true;
}

/**
 * Auth via the backend, load from snapshot + log, store only the delta since the last
 * confirmed state vector, then tell clients what is saved ("saved means saved").
 */
export class MedrawExtension implements Extension {
  extensionName = 'medraw';
  private readonly docs = new Map<string, DocMeta>();
  private retryTimer: NodeJS.Timeout | null = null;
  private instance: Hocuspocus | null = null;

  constructor(
    private readonly backend: BackendClient,
    private readonly retryEveryMs: number,
    private readonly log: Pick<Console, 'info' | 'warn' | 'error'> = console,
    private readonly limits: SyncLimits = DEFAULT_LIMITS,
    /** Shared with the backend; without it the notification endpoint answers nothing. */
    private readonly internalSecret: string | null = null,
  ) {}

  async onConfigure({ instance }: { instance: Hocuspocus }) {
    this.instance = instance;
    this.retryTimer = setInterval(() => this.retryFailed(), this.retryEveryMs);
    this.retryTimer.unref();
  }

  async onDestroy() {
    if (this.retryTimer) clearInterval(this.retryTimer);
  }

  async onAuthenticate(data: onAuthenticatePayload<ConnContext>): Promise<ConnContext> {
    const boardId = boardIdFrom(data.documentName);
    if (!boardId || !data.token) throw new SyncRefusal('forbidden');
    let auth;
    try {
      auth = await this.backend.authorize(data.token, boardId);
    } catch (e) {
      const refused = e instanceof BackendError && [400, 401, 403, 404].includes(e.status);
      if (!refused) this.log.warn(`[medraw] authorize for ${boardId} unavailable: ${String(e)}`);
      throw new SyncRefusal(refused ? 'forbidden' : 'unavailable');
    }
    const existing = this.docs.get(data.documentName);
    if (existing && existing.orgId !== auth.orgId) throw new SyncRefusal('forbidden');
    data.connectionConfig.readOnly = auth.readOnly;
    return {
      userId: auth.userId,
      orgId: auth.orgId,
      displayName: auth.displayName,
      access: auth.access,
      boardId,
      schemaVersion: auth.clientSchemaVersion,
    };
  }

  async onLoadDocument({ document, documentName, context }: onLoadDocumentPayload<ConnContext>) {
    let state;
    try {
      state = await this.backend.state(context.orgId, context.boardId);
    } catch (e) {
      this.log.warn(`[medraw] load of ${context.boardId} failed: ${String(e)}`);
      throw new SyncRefusal(e instanceof BackendError && e.status === 404 ? 'forbidden' : 'unavailable');
    }
    const parts: Uint8Array[] = [];
    if (state.snapshot) parts.push(Buffer.from(state.snapshot, 'base64'));
    for (const u of state.updates) parts.push(Buffer.from(u.update, 'base64'));
    let loadedBytes = 0;
    if (parts.length > 0) {
      const merged = Y.mergeUpdates(parts);
      loadedBytes = merged.byteLength;
      Y.applyUpdate(document, merged, LOAD_ORIGIN);
    }
    const sv = Y.encodeStateVector(document);
    this.docs.set(documentName, {
      orgId: context.orgId,
      boardId: context.boardId,
      storedSv: sv,
      storedDs: Y.encodeStateAsUpdate(document, sv),
      lastSeq: state.lastSeq,
      pendingUsers: new Set(),
      failedPayload: null,
      snapshotDue: false,
      snapshotInFlight: false,
      estimatedBytes: loadedBytes,
      full: false,
      gone: false,
    });
  }

  async connected({ connection, documentName, context }: connectedPayload<ConnContext>) {
    const meta = this.docs.get(documentName);
    const hello: ServerMessage = {
      type: 'hello',
      schemaVersion: context.schemaVersion,
      access: context.access,
      readOnly: connection.readOnly,
      savedSv: meta ? b64(meta.storedSv) : null,
    };
    connection.sendStateless(JSON.stringify(hello));
    if (meta?.full) {
      connection.readOnly = true;
      connection.sendStateless(JSON.stringify({ type: 'board-full' } satisfies ServerMessage));
    }
  }

  async onChange({ documentName, context, document, update }: onChangePayload<ConnContext>) {
    const meta = this.docs.get(documentName);
    if (!meta) return;
    if (context?.userId) meta.pendingUsers.add(context.userId);
    meta.estimatedBytes += update?.byteLength ?? 0;
    if (!meta.full && meta.estimatedBytes > this.limits.maxDocBytes) {
      // The estimate only ever grows; measure the real size before deciding (rare, so the cost is fine).
      meta.estimatedBytes = Y.encodeStateAsUpdate(document).byteLength;
      if (meta.estimatedBytes > this.limits.maxDocBytes) this.markFull(document, meta);
    }
  }

  async onStoreDocument(payload: onStoreDocumentPayload<ConnContext>) {
    const { document, documentName } = payload;
    const meta = this.docs.get(documentName);
    if (!meta || meta.gone) return;
    // Capture delta, full state and vector together, synchronously, so they describe one instant.
    const sv = Y.encodeStateVector(document);
    const ds = Y.encodeStateAsUpdate(document, sv);
    if (sameSv(meta.storedSv, sv) && Buffer.compare(Buffer.from(ds), Buffer.from(meta.storedDs)) === 0) {
      meta.failedPayload = null;
      return;
    }
    const delta = Y.encodeStateAsUpdate(document, meta.storedSv);
    // The whole document is encoded only when a snapshot is actually wanted, not on every store.
    const full = meta.snapshotDue ? Y.encodeStateAsUpdate(document) : null;
    const users = [...meta.pendingUsers];
    meta.pendingUsers.clear();
    try {
      const res = await this.backend.append(meta.orgId, meta.boardId, users.length === 1 ? users[0]! : null, delta);
      meta.storedSv = sv;
      meta.storedDs = ds;
      meta.lastSeq = res.seq;
      meta.failedPayload = null;
      this.broadcast(document, { type: 'saved', sv: b64(sv), seq: res.seq });
      // A snapshot must describe exactly the state stored at res.seq.
      let snapshot = meta.snapshotInFlight ? null : full;
      if (!snapshot && res.compactionDue && !meta.snapshotInFlight) {
        const unchanged =
          sameSv(Y.encodeStateVector(document), sv) &&
          Buffer.compare(Buffer.from(Y.encodeStateAsUpdate(document, sv)), Buffer.from(ds)) === 0;
        if (unchanged) snapshot = Y.encodeStateAsUpdate(document);
        else meta.snapshotDue = true;
      }
      if (snapshot) {
        meta.snapshotDue = false;
        meta.snapshotInFlight = true;
        meta.estimatedBytes = snapshot.byteLength;
        this.backend
          .saveVersion(meta.orgId, meta.boardId, res.seq, snapshot)
          .catch((e) => {
            meta.snapshotDue = true;
            this.log.warn(`[medraw] snapshot for ${meta.boardId} failed, will retry on a later store: ${String(e)}`);
          })
          .finally(() => {
            meta.snapshotInFlight = false;
          });
      }
    } catch (e) {
      if (e instanceof BackendError && (e.status === 404 || e.status === 410)) {
        // Board was deleted: retrying can never succeed, so stop, tell everyone and let it unload (P5).
        this.closeGone(document, meta);
        return;
      }
      if (e instanceof BackendError && (e.status === 400 || e.status === 413)) {
        // The backend will never accept this write, so retrying would spin forever. Stop taking changes
        // and tell everyone; each browser still holds its own copy.
        meta.failedPayload = null;
        this.log.error(`[medraw] board ${meta.boardId}: backend refused the write (${e.status}); board frozen`);
        this.markFull(document, meta);
        return;
      }
      users.forEach((u) => meta.pendingUsers.add(u));
      meta.failedPayload = payload;
      this.broadcast(document, { type: 'save-failed' });
      this.log.error(`[medraw] store for ${meta.boardId} failed, will retry: ${String(e)}`);
      throw e;
    }
  }

  /** The backend posts /internal/boards/{id}/gone when a board is deleted so its users hear at once (P5); anything else is a 404. */
  async onRequest({ request, response }: onRequestPayload) {
    const path = (request.url ?? '').split('?')[0]!;
    if (!path.startsWith('/internal/')) return;
    const match = /^\/internal\/boards\/([^/]+)\/gone$/.exec(path);
    const boardId = match ? boardIdFrom(docNameFor(match[1]!)) : null;
    const allowed = request.method === 'POST' && boardId !== null && this.secretMatches(request.headers['x-internal-secret']);
    request.resume();
    if (allowed) {
      const name = docNameFor(boardId!);
      const document = this.instance?.documents.get(name);
      const meta = this.docs.get(name);
      if (document && meta) this.closeGone(document, meta);
    }
    response.writeHead(allowed ? 204 : 404).end();
    // An empty rejection tells Hocuspocus the request is answered; it then skips its own welcome page.
    return Promise.reject();
  }

  private secretMatches(given: string | string[] | undefined): boolean {
    if (!this.internalSecret || typeof given !== 'string') return false;
    const digest = (v: string) => createHash('sha256').update(v).digest();
    return timingSafeEqual(digest(given), digest(this.internalSecret));
  }

  /** Tells everyone on a deleted board, then drops their connections; nothing more is stored for it. */
  private closeGone(document: Document, meta: DocMeta) {
    if (meta.gone) return;
    meta.gone = true;
    meta.failedPayload = null;
    this.log.warn(`[medraw] board ${meta.boardId} no longer exists; closing its connections`);
    this.broadcast(document, { type: 'board-gone' });
    setTimeout(() => this.instance?.closeConnections(document.name), 50);
  }

  /** One oversized update would be held in memory and relayed to every client on the board. */
  async beforeHandleMessage({ update }: { update: Uint8Array }) {
    if (update && update.byteLength > this.limits.maxMessageBytes) {
      throw new SyncRefusal('forbidden');
    }
  }

  /**
   * Never let a client claim another person's name or id in presence, and drop presence states far larger
   * than cursors, selections and live ink ever need (they are relayed to everyone on the board).
   */
  async beforeHandleAwareness({ states, context }: beforeHandleAwarenessPayload<ConnContext>) {
    if (!context) return;
    for (const [clientId, state] of states) {
      if (JSON.stringify(state).length > MAX_PRESENCE_CHARS) {
        states.delete(clientId);
        continue;
      }
      const user = (state.user ?? {}) as Record<string, unknown>;
      state.user = { ...user, id: context.userId, name: context.displayName };
    }
  }

  /** Hocuspocus aborts an unload when this throws: a board with unstored changes stays in memory until a retry succeeds. */
  async beforeUnloadDocument({ documentName }: { documentName: string }) {
    if (this.instance?.isShuttingDown) return;
    if (this.docs.get(documentName)?.failedPayload) {
      throw new Error(`[medraw] ${documentName} has unstored changes; keeping it loaded`);
    }
  }

  async afterUnloadDocument({ documentName }: afterUnloadDocumentPayload) {
    this.docs.delete(documentName);
  }

  /** Freezes a board at its size limit: every connection becomes read-only and is told why. */
  private markFull(document: Document, meta: DocMeta) {
    if (meta.full) return;
    meta.full = true;
    this.log.warn(`[medraw] board ${meta.boardId} reached its size limit (${meta.estimatedBytes} bytes); now read-only`);
    // The map is keyed by connection.
    document.connections.forEach((_clients, connection) => {
      connection.readOnly = true;
    });
    this.broadcast(document, { type: 'board-full' });
  }

  private broadcast(document: Document, msg: ServerMessage) {
    document.broadcastStateless(JSON.stringify(msg));
  }

  private retryFailed() {
    if (!this.instance) return;
    for (const [name, meta] of this.docs) {
      const payload = meta.failedPayload;
      const document = this.instance.documents.get(name);
      if (payload && document) {
        this.instance.storeDocumentHooks(document, { ...payload, document }, true).catch(() => undefined);
      }
    }
  }
}
