/** One image waiting to reach the server. Bytes are already metadata-free. */
export interface QueuedImage {
  boardId: string;
  fileId: string;
  display: ArrayBuffer;
  displayType: string;
  width: number;
  height: number;
  /** Full-resolution copy, present only when the display image was scaled down. */
  original?: ArrayBuffer;
  originalType?: string;
  queuedAt: number;
}

/** Durable store for uploads in flight, so an image added offline survives a refresh and is sent later. */
export interface UploadQueue {
  put(item: QueuedImage): Promise<void>;
  get(boardId: string, fileId: string): Promise<QueuedImage | undefined>;
  list(boardId: string): Promise<QueuedImage[]>;
  delete(boardId: string, fileId: string): Promise<void>;
}

const keyOf = (boardId: string, fileId: string) => `${boardId}:${fileId}`;

export class MemoryUploadQueue implements UploadQueue {
  private readonly items = new Map<string, QueuedImage>();

  async put(item: QueuedImage) {
    this.items.set(keyOf(item.boardId, item.fileId), item);
  }

  async get(boardId: string, fileId: string) {
    return this.items.get(keyOf(boardId, fileId));
  }

  async list(boardId: string) {
    return [...this.items.values()].filter((i) => i.boardId === boardId).sort((a, b) => a.queuedAt - b.queuedAt);
  }

  async delete(boardId: string, fileId: string) {
    this.items.delete(keyOf(boardId, fileId));
  }
}

const DB_NAME = 'medraw-uploads';
const STORE = 'pending';

/** IndexedDB-backed queue. Stores ArrayBuffers (not Blobs), which every browser persists reliably. */
export class IndexedDbUploadQueue implements UploadQueue {
  private db: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  async put(item: QueuedImage) {
    await this.run('readwrite', (s) => s.put(item, keyOf(item.boardId, item.fileId)));
  }

  async get(boardId: string, fileId: string) {
    return this.run<QueuedImage | undefined>('readonly', (s) => s.get(keyOf(boardId, fileId)));
  }

  async list(boardId: string) {
    const range = IDBKeyRange.bound(`${boardId}:`, `${boardId}:￿`);
    const all = await this.run<QueuedImage[]>('readonly', (s) => s.getAll(range));
    return all.sort((a, b) => a.queuedAt - b.queuedAt);
  }

  async delete(boardId: string, fileId: string) {
    await this.run('readwrite', (s) => s.delete(keyOf(boardId, fileId)));
  }

  private open(): Promise<IDBDatabase> {
    if (!this.db) {
      this.db = new Promise<IDBDatabase>((resolve, reject) => {
        const req = this.factory.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('could not open the upload queue'));
      });
      this.db.catch(() => (this.db = null));
    }
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error ?? new Error('upload queue write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('upload queue write aborted'));
    });
  }
}

/** Private browsing and locked-down browsers may have no IndexedDB: uploads then live for this page only. */
export function createUploadQueue(): UploadQueue {
  try {
    if (typeof indexedDB !== 'undefined') return new IndexedDbUploadQueue();
  } catch {
    // fall through
  }
  return new MemoryUploadQueue();
}
