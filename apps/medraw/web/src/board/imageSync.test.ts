import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { MetadataStripper } from '../integrations/metadataStripper';
import { blobToDataUrl, ImageSync, type ImageScene, type ImageState, type ImageTransport, type SceneFile } from './imageSync';
import { IndexedDbUploadQueue, MemoryUploadQueue, type UploadQueue } from './uploadQueue';

class FakeScene implements ImageScene {
  files: Record<string, SceneFile> = {};
  refs: string[] = [];
  statuses: Record<string, string> = {};
  getFiles() {
    return this.files;
  }
  addFiles(files: SceneFile[]) {
    for (const f of files) this.files[f.id] = f;
  }
  getReferencedFileIds() {
    return this.refs;
  }
  setImageStatus(fileId: string, status: string) {
    this.statuses[fileId] = status;
  }
}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`http ${status}`);
  }
}

/** In-memory server: content-addressed like the real one. */
class FakeServer implements ImageTransport {
  stored = new Map<string, Blob>();
  uploads: string[] = [];
  failWith: number | null = null;
  async upload(blob: Blob, role: 'display' | 'original') {
    if (this.failWith !== null) throw new HttpError(this.failWith);
    const assetId = `asset-${blob.size}-${role}`;
    this.stored.set(assetId, blob);
    this.uploads.push(role);
    return { assetId, mime: blob.type, byteSize: blob.size };
  }
  async download(assetId: string) {
    const blob = this.stored.get(assetId);
    if (!blob) throw new HttpError(404);
    return blob;
  }
}

/** Stand-in for the canvas stripper: "width" is encoded as the first byte so tests can fake sizes. */
const stripper: MetadataStripper = {
  async strip(source) {
    const bytes = new Uint8Array(await source.arrayBuffer());
    return { blob: new Blob([bytes], { type: source.type || 'image/png' }), width: bytes[0] * 100, height: 100 };
  },
};

const png = (width: number, size = 2000) => new Blob([new Uint8Array(size).fill(width)], { type: 'image/png' });
const flush = async (rounds = 12) => {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 0));
};

function setup(opts: { queue?: UploadQueue; doc?: Y.Doc; server?: FakeServer } = {}) {
  const doc = opts.doc ?? new Y.Doc();
  const scene = new FakeScene();
  const server = opts.server ?? new FakeServer();
  const queue = opts.queue ?? new MemoryUploadQueue();
  const originals = new Map<string, Blob>();
  let state: ImageState = { uploading: 0, waiting: 0, failed: [], uploaded: 0 };
  const sync = new ImageSync({
    boardId: 'board-1', doc, scene, transport: server, stripper, queue, originals,
    isPermanent: (e) => e instanceof HttpError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429,
    onState: (s) => (state = s),
  });
  const addLocal = async (fileId: string, blob: Blob) => {
    scene.files[fileId] = { id: fileId, dataURL: await blobToDataUrl(blob), mimeType: blob.type };
    scene.refs.push(fileId);
    sync.onSceneChange();
  };
  return { doc, scene, server, queue, originals, sync, addLocal, state: () => state };
}

afterEach(() => vi.useRealTimers());

describe('ImageSync', () => {
  it('uploads a new image once and shares only a small reference, never the bytes', async () => {
    const t = setup();
    await t.addLocal('f1', png(8, 300_000));
    await flush();
    t.sync.onSceneChange();
    await flush();
    expect(t.server.uploads).toEqual(['display']);
    const meta = t.doc.getMap('files').get('f1') as { assetId: string; size: number; width: number };
    expect(meta.assetId).toBeTruthy();
    expect(meta.size).toBe(300_000);
    expect(meta.width).toBe(800);
    expect(Y.encodeStateAsUpdate(t.doc).byteLength).toBeLessThan(500);
    expect(t.scene.statuses.f1).toBe('saved');
    expect(await t.queue.list('board-1')).toEqual([]);
    expect(t.state()).toMatchObject({ uploading: 0, waiting: 0, failed: [], uploaded: 1 });
  });

  it('D9: the same image used twice is uploaded and referenced once', async () => {
    const t = setup();
    await t.addLocal('same', png(5));
    t.scene.refs.push('same');
    t.sync.onSceneChange();
    await flush();
    expect(t.server.uploads).toEqual(['display']);
    expect([...t.doc.getMap('files').keys()]).toEqual(['same']);
  });

  it('keeps a full-resolution copy only when the preview was scaled down', async () => {
    const t = setup();
    t.originals.set('big', png(20, 5000));
    await t.addLocal('big', png(14, 3000));
    t.originals.set('small', png(6, 1000));
    await t.addLocal('small', png(6, 1001));
    await flush();
    const files = t.doc.getMap('files');
    expect((files.get('big') as { originalAssetId?: string }).originalAssetId).toBeTruthy();
    expect((files.get('small') as { originalAssetId?: string }).originalAssetId).toBeUndefined();
    expect(t.server.uploads.filter((r) => r === 'original')).toHaveLength(1);
  });

  it('downloads an image another user added and gives it to the scene', async () => {
    const a = setup();
    await a.addLocal('f1', png(7));
    await flush();
    const b = setup({ server: a.server });
    b.scene.refs.push('f1');
    Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc), 'remote');
    await flush();
    expect(b.scene.files.f1.dataURL).toBe(a.scene.files.f1.dataURL);
    expect(b.server.uploads).toEqual(['display']);
  });

  it('D8: keeps the image when the server is unreachable and sends it on retry', async () => {
    const t = setup();
    t.server.failWith = 503;
    await t.addLocal('f1', png(4));
    await flush();
    expect(t.state()).toMatchObject({ waiting: 1, uploading: 0, failed: [] });
    expect(t.doc.getMap('files').has('f1')).toBe(false);
    expect(await t.queue.list('board-1')).toHaveLength(1);
    t.server.failWith = null;
    t.sync.retry();
    await flush();
    expect(t.state()).toMatchObject({ waiting: 0, uploading: 0, uploaded: 1 });
    expect(t.doc.getMap('files').has('f1')).toBe(true);
    expect(await t.queue.list('board-1')).toEqual([]);
    t.sync.destroy();
  });

  it('retries by itself with backoff', async () => {
    vi.useFakeTimers();
    const t = setup();
    t.server.failWith = 503;
    await t.addLocal('f1', png(4));
    await vi.advanceTimersByTimeAsync(50);
    expect(t.state().waiting).toBe(1);
    t.server.failWith = null;
    await vi.advanceTimersByTimeAsync(2500);
    expect(t.doc.getMap('files').has('f1')).toBe(true);
    expect(t.state().waiting).toBe(0);
    t.sync.destroy();
  });

  it('reports a refused image with the reason and marks the element as failed', async () => {
    const t = setup();
    t.server.failWith = 422;
    await t.addLocal('f1', png(4));
    await flush();
    expect(t.state().failed).toEqual([{ fileId: 'f1', message: 'http 422' }]);
    expect(t.scene.statuses.f1).toBe('error');
    expect(await t.queue.list('board-1')).toEqual([]);
    t.sync.onSceneChange();
    await flush();
    expect(t.server.uploads).toEqual([]);
    t.server.failWith = null;
    t.sync.retry();
    await flush();
    expect(t.state()).toMatchObject({ failed: [], uploaded: 1 });
    expect(t.scene.statuses.f1).toBe('saved');
  });

  it('resumes an unsent image after a refresh: still visible locally, uploaded when possible', async () => {
    const queue = new IndexedDbUploadQueue();
    const first = setup({ queue });
    first.server.failWith = 0;
    await first.addLocal('f1', png(9, 4096));
    await flush(30);
    expect(first.state().waiting).toBe(1);
    first.sync.destroy();

    const reloaded = setup({ queue: new IndexedDbUploadQueue() });
    reloaded.scene.refs.push('f1');
    await reloaded.sync.start();
    await flush(30);
    expect(reloaded.scene.files.f1.dataURL.startsWith('data:image/png;base64,')).toBe(true);
    expect(reloaded.server.uploads).toEqual(['display']);
    expect(reloaded.doc.getMap('files').has('f1')).toBe(true);
    expect(await new IndexedDbUploadQueue().list('board-1')).toEqual([]);
  });

  it('writes nothing after it has been destroyed', async () => {
    const t = setup();
    let release: () => void = () => undefined;
    t.server.upload = () => new Promise((resolve) => (release = () => resolve({ assetId: 'late', mime: 'image/png', byteSize: 1 })));
    await t.addLocal('f1', png(4));
    await flush();
    t.sync.destroy();
    release();
    await flush();
    expect(t.doc.getMap('files').size).toBe(0);
  });
});
