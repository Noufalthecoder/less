import * as Y from 'yjs';
import { base64ToBytes, bytesToBase64 } from '../sync/protocol';

export type PillKind = 'connecting' | 'saved' | 'saving' | 'offline' | 'not-saved' | 'read-only';

export interface SyncPill {
  kind: PillKind;
  /** Local changes the server has not confirmed yet. */
  unsent: number;
}

interface Persisted {
  unsent: number;
  savedSv: string | null;
}

export interface StatusStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const NOT_SAVED_AFTER_MS = 5000;

/** True when every change in `local` is included in `saved` (both are Yjs state vectors). */
export function stateVectorCovers(saved: Map<number, number>, local: Map<number, number>): boolean {
  for (const [client, clock] of local) {
    if ((saved.get(client) ?? 0) < clock) return false;
  }
  return true;
}

/**
 * Decides what the status pill says. "Saved" is shown only when the server's confirmed state
 * vector covers this device's document, so saved really means stored in Postgres.
 */
export class SyncStatusTracker {
  private socketConnected = false;
  private browserOnline = true;
  private everConnected = false;
  private readOnly = false;
  private saveFailed = false;
  private pendingSince: number | null = null;
  private savedSv = new Map<number, number>();
  private unsent = 0;
  private last: SyncPill = { kind: 'connecting', unsent: 0 };
  private readonly listeners = new Set<(p: SyncPill) => void>();
  private readonly onUpdate: (update: Uint8Array, origin: unknown) => void;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly doc: Y.Doc,
    private readonly storageKey: string,
    private readonly isLocalOrigin: (origin: unknown) => boolean,
    private readonly storage: StatusStorage | null,
    private readonly now: () => number = Date.now,
  ) {
    const persisted = this.load();
    this.unsent = persisted.unsent;
    if (persisted.savedSv) {
      try {
        this.savedSv = Y.decodeStateVector(base64ToBytes(persisted.savedSv));
      } catch {
        this.savedSv = new Map();
      }
    }
    this.onUpdate = (_u, origin) => {
      if (this.isLocalOrigin(origin)) {
        this.unsent++;
        if (this.pendingSince === null) this.pendingSince = this.now();
        this.persist();
      }
      this.emit();
    };
    doc.on('update', this.onUpdate);
  }

  start() {
    this.timer = setInterval(() => this.emit(), 1000);
    this.emit();
  }

  destroy() {
    if (this.timer) clearInterval(this.timer);
    this.doc.off('update', this.onUpdate);
    this.listeners.clear();
  }

  subscribe(fn: (p: SyncPill) => void): () => void {
    this.listeners.add(fn);
    fn(this.last);
    return () => this.listeners.delete(fn);
  }

  private get connected(): boolean {
    return this.socketConnected && this.browserOnline;
  }

  /** The browser's own offline/online signal, which arrives long before a socket times out. */
  setBrowserOnline(online: boolean) {
    this.browserOnline = online;
    if (online) this.pendingSince = this.now();
    this.emit();
  }

  setConnected(connected: boolean) {
    this.socketConnected = connected;
    if (connected) {
      this.everConnected = true;
      this.pendingSince = this.now();
    }
    this.saveFailed = false;
    this.emit();
  }

  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly;
    this.emit();
  }

  /** Server confirmed everything up to this state vector is in the database. */
  markSaved(svBase64: string | null) {
    if (!svBase64) return;
    const sv = Y.decodeStateVector(base64ToBytes(svBase64));
    for (const [client, clock] of sv) {
      if ((this.savedSv.get(client) ?? 0) < clock) this.savedSv.set(client, clock);
    }
    this.saveFailed = false;
    this.persist();
    this.emit();
  }

  markSaveFailed() {
    this.saveFailed = true;
    this.emit();
  }

  current(): SyncPill {
    const covered = stateVectorCovers(this.savedSv, Y.decodeStateVector(Y.encodeStateVector(this.doc)));
    if (covered) {
      if (this.unsent !== 0 || this.pendingSince !== null) {
        this.unsent = 0;
        this.pendingSince = null;
        this.persist();
      }
    } else if (this.pendingSince === null) {
      this.pendingSince = this.now();
    }
    if (this.readOnly) return { kind: 'read-only', unsent: 0 };
    if (!this.connected) {
      if (!this.everConnected && covered) return { kind: 'connecting', unsent: 0 };
      return { kind: 'offline', unsent: covered ? 0 : Math.max(this.unsent, 1) };
    }
    if (covered) return { kind: 'saved', unsent: 0 };
    const waited = this.now() - (this.pendingSince ?? this.now());
    const kind = this.saveFailed || waited > NOT_SAVED_AFTER_MS ? 'not-saved' : 'saving';
    return { kind, unsent: Math.max(this.unsent, 1) };
  }

  private emit() {
    const next = this.current();
    if (next.kind === this.last.kind && next.unsent === this.last.unsent) return;
    this.last = next;
    this.listeners.forEach((fn) => fn(next));
  }

  private load(): Persisted {
    try {
      const raw = this.storage?.getItem(this.storageKey);
      if (raw) {
        const p = JSON.parse(raw) as Persisted;
        return { unsent: Number(p.unsent) || 0, savedSv: typeof p.savedSv === 'string' ? p.savedSv : null };
      }
    } catch {
      // corrupt entry: start clean, the state vector comparison stays authoritative
    }
    return { unsent: 0, savedSv: null };
  }

  private persist() {
    try {
      this.storage?.setItem(this.storageKey, JSON.stringify({ unsent: this.unsent, savedSv: encodeSv(this.savedSv) }));
    } catch {
      // storage full or blocked: status still works for this session
    }
  }
}

function encodeSv(sv: Map<number, number>): string | null {
  if (sv.size === 0) return null;
  return bytesToBase64(encodeStateVectorMap(sv));
}

/** Encodes a client→clock map in the Yjs state vector wire format (varuint count, then pairs). */
export function encodeStateVectorMap(sv: Map<number, number>): Uint8Array {
  const out: number[] = [];
  const writeVarUint = (n: number) => {
    let v = n;
    while (v > 127) {
      out.push(128 | (v % 128));
      v = Math.floor(v / 128);
    }
    out.push(v);
  };
  writeVarUint(sv.size);
  for (const [client, clock] of sv) {
    writeVarUint(client);
    writeVarUint(clock);
  }
  return new Uint8Array(out);
}
