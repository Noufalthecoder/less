import * as Y from 'yjs';
import type { MetadataStripper } from '../integrations/metadataStripper';
import { LOCAL_ORIGIN } from './binding';
import type { QueuedImage, UploadQueue } from './uploadQueue';

/** What the shared document holds per image: a reference only. Image bytes are never put into Yjs. */
export interface FileMeta {
  mime: string;
  size: number;
  assetId: string;
  width?: number;
  height?: number;
  /** Full-resolution copy for export, when the board shows a scaled-down preview. */
  originalAssetId?: string;
}

export interface SceneFile {
  id: string;
  dataURL: string;
  mimeType: string;
}

/** Adapter over the Excalidraw API so the logic is testable without a browser. */
export interface ImageScene {
  getFiles(): Record<string, SceneFile | undefined>;
  addFiles(files: (SceneFile & { created: number })[]): void;
  /** fileIds used by image elements that are not deleted. */
  getReferencedFileIds(): string[];
  setImageStatus(fileId: string, status: 'saved' | 'error'): void;
}

export interface ImageTransport {
  upload(blob: Blob, role: 'display' | 'original'): Promise<{ assetId: string; mime: string; byteSize: number }>;
  download(assetId: string): Promise<Blob>;
}

export interface ImageState {
  /** Being prepared or sent right now. */
  uploading: number;
  /** Could not be sent yet (offline or server trouble); kept locally and retried. */
  waiting: number;
  /** Refused for good, with the reason to show. */
  failed: { fileId: string; message: string }[];
  /** Images this device has uploaded during this visit. */
  uploaded: number;
}

export interface ImageSyncDeps {
  boardId: string;
  doc: Y.Doc;
  scene: ImageScene;
  transport: ImageTransport;
  stripper: MetadataStripper;
  queue: UploadQueue;
  /** Original files as picked by the user, keyed by fileId (filled by the generateIdForFile hook). */
  originals: Map<string, Blob>;
  /** True for errors that retrying cannot fix (bad file, no permission). */
  isPermanent(error: unknown): boolean;
  onState(state: ImageState): void;
  now?: () => number;
}

const SCAN_INTERVAL_MS = 250;
const RETRY_MIN_MS = 2000;
const RETRY_MAX_MS = 30_000;

export async function dataUrlToBlob(dataURL: string): Promise<Blob> {
  return (await fetch(dataURL)).blob();
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

/**
 * Keeps board images in step between devices.
 * Local image → strip metadata → durable queue → upload → write {assetId} into doc.files.
 * Remote reference → download → hand the picture to Excalidraw.
 * An upload that cannot go out stays in the queue (survives refresh) and is retried.
 */
export class ImageSync {
  readonly yFiles: Y.Map<FileMeta>;
  private readonly jobs = new Set<string>();
  private readonly waiting = new Set<string>();
  private readonly failed = new Map<string, string>();
  private readonly downloads = new Set<string>();
  private readonly downloadRetryAt = new Map<string, number>();
  private uploaded = 0;
  private retryDelay = RETRY_MIN_MS;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private lastScan = 0;
  private destroyed = false;
  private readonly now: () => number;
  private readonly observer: () => void;

  constructor(private readonly deps: ImageSyncDeps) {
    this.yFiles = deps.doc.getMap<FileMeta>('files');
    this.now = deps.now ?? Date.now;
    this.observer = () => this.scan();
    this.yFiles.observe(this.observer);
  }

  /** Resumes uploads left over from an earlier visit, then looks at the scene. */
  async start(): Promise<void> {
    try {
      for (const item of await this.deps.queue.list(this.deps.boardId)) {
        if (this.destroyed) return;
        if (!this.deps.scene.getFiles()[item.fileId]) {
          const dataURL = await blobToDataUrl(new Blob([item.display], { type: item.displayType }));
          if (this.destroyed) return;
          this.deps.scene.addFiles([{ id: item.fileId, dataURL, mimeType: item.displayType, created: this.now() }]);
        }
        if (!this.jobs.has(item.fileId)) {
          this.jobs.add(item.fileId);
          void this.uploadQueued(item.fileId);
        }
      }
    } catch {
      // queue unreadable: nothing to resume, new uploads still work
    }
    this.scan();
  }

  destroy() {
    this.destroyed = true;
    this.yFiles.unobserve(this.observer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.scanTimer) clearTimeout(this.scanTimer);
  }

  /** Call on every scene change; the real work is throttled. */
  onSceneChange() {
    if (this.destroyed || this.scanTimer) return;
    const wait = SCAN_INTERVAL_MS - (this.now() - this.lastScan);
    if (wait <= 0) this.scan();
    else this.scanTimer = setTimeout(() => this.scan(), wait);
  }

  /** Try everything again now: waiting uploads, refused ones, and missing downloads. */
  retry() {
    if (this.destroyed) return;
    this.retryDelay = RETRY_MIN_MS;
    this.failed.clear();
    this.downloadRetryAt.clear();
    for (const fileId of [...this.waiting]) {
      this.waiting.delete(fileId);
      this.jobs.add(fileId);
      void this.uploadQueued(fileId);
    }
    this.emit();
    this.scan();
  }

  private scan() {
    if (this.destroyed) return;
    if (this.scanTimer) clearTimeout(this.scanTimer);
    this.scanTimer = null;
    this.lastScan = this.now();
    const files = this.deps.scene.getFiles();
    for (const fileId of new Set(this.deps.scene.getReferencedFileIds())) {
      const meta = this.yFiles.get(fileId);
      const local = files[fileId];
      if (!meta && local && !this.jobs.has(fileId) && !this.waiting.has(fileId) && !this.failed.has(fileId)) {
        this.jobs.add(fileId);
        void this.prepareAndUpload(fileId, local.dataURL);
      } else if (meta && !local && !this.downloads.has(fileId) && (this.downloadRetryAt.get(fileId) ?? 0) <= this.now()) {
        this.downloads.add(fileId);
        void this.download(fileId, meta);
      }
    }
    this.emit();
  }

  private async prepareAndUpload(fileId: string, dataURL: string) {
    this.emit();
    try {
      const display = await this.deps.stripper.strip(await dataUrlToBlob(dataURL));
      const item: QueuedImage = {
        boardId: this.deps.boardId,
        fileId,
        display: await display.blob.arrayBuffer(),
        displayType: display.blob.type,
        width: display.width,
        height: display.height,
        queuedAt: this.now(),
      };
      const picked = this.deps.originals.get(fileId);
      if (picked) {
        try {
          const original = await this.deps.stripper.strip(picked);
          if (original.width > display.width + 1 || original.height > display.height + 1) {
            item.original = await original.blob.arrayBuffer();
            item.originalType = original.blob.type;
          }
        } catch {
          // the preview is enough to share the image; only the full-resolution copy is skipped
        }
      }
      if (this.destroyed) return;
      await this.deps.queue.put(item);
    } catch (e) {
      this.fail(fileId, e instanceof Error ? e.message : 'This image could not be prepared for upload');
      return;
    }
    await this.uploadQueued(fileId);
  }

  private async uploadQueued(fileId: string) {
    this.emit();
    const { boardId, queue, transport, doc, scene } = this.deps;
    let displayStored = this.yFiles.has(fileId);
    try {
      const item = await queue.get(boardId, fileId);
      if (!item) {
        this.jobs.delete(fileId);
        this.emit();
        return;
      }
      if (!displayStored) {
        const saved = await transport.upload(new Blob([item.display], { type: item.displayType }), 'display');
        if (this.destroyed) return;
        const meta: FileMeta = { mime: saved.mime, size: saved.byteSize, assetId: saved.assetId, width: item.width, height: item.height };
        doc.transact(() => {
          if (!this.yFiles.has(fileId)) this.yFiles.set(fileId, meta);
        }, LOCAL_ORIGIN);
        displayStored = true;
        this.uploaded++;
        scene.setImageStatus(fileId, 'saved');
      }
      if (item.original && item.originalType && !this.yFiles.get(fileId)?.originalAssetId) {
        const saved = await transport.upload(new Blob([item.original], { type: item.originalType }), 'original');
        if (this.destroyed) return;
        doc.transact(() => {
          const current = this.yFiles.get(fileId);
          if (current && !current.originalAssetId) this.yFiles.set(fileId, { ...current, originalAssetId: saved.assetId });
        }, LOCAL_ORIGIN);
      }
      await queue.delete(boardId, fileId);
      this.deps.originals.delete(fileId);
      this.jobs.delete(fileId);
      this.retryDelay = RETRY_MIN_MS;
      this.emit();
    } catch (e) {
      if (this.destroyed) return;
      if (this.deps.isPermanent(e)) {
        await queue.delete(boardId, fileId).catch(() => undefined);
        if (displayStored) {
          // the shared preview is safe; only the optional full-resolution copy was refused
          this.jobs.delete(fileId);
          this.emit();
        } else {
          this.fail(fileId, e instanceof Error ? e.message : 'The server refused this image');
        }
        return;
      }
      this.jobs.delete(fileId);
      this.waiting.add(fileId);
      this.emit();
      this.scheduleRetry();
    }
  }

  private async download(fileId: string, meta: FileMeta) {
    try {
      const blob = await this.deps.transport.download(meta.assetId);
      const dataURL = await blobToDataUrl(blob.type ? blob : new Blob([blob], { type: meta.mime }));
      if (this.destroyed) return;
      if (!this.deps.scene.getFiles()[fileId]) {
        this.deps.scene.addFiles([{ id: fileId, dataURL, mimeType: meta.mime, created: this.now() }]);
      }
      this.downloadRetryAt.delete(fileId);
    } catch {
      this.downloadRetryAt.set(fileId, this.now() + this.retryDelay);
      this.scheduleRetry();
    } finally {
      this.downloads.delete(fileId);
    }
  }

  private fail(fileId: string, message: string) {
    this.jobs.delete(fileId);
    this.failed.set(fileId, message);
    if (!this.destroyed) this.deps.scene.setImageStatus(fileId, 'error');
    this.emit();
  }

  private scheduleRetry() {
    if (this.destroyed || this.retryTimer) return;
    const delay = this.retryDelay;
    this.retryDelay = Math.min(RETRY_MAX_MS, this.retryDelay * 2);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.destroyed) return;
      for (const fileId of [...this.waiting]) {
        this.waiting.delete(fileId);
        this.jobs.add(fileId);
        void this.uploadQueued(fileId);
      }
      this.scan();
    }, delay);
  }

  private emit() {
    if (this.destroyed) return;
    this.deps.onState({
      uploading: this.jobs.size,
      waiting: this.waiting.size,
      failed: [...this.failed].map(([fileId, message]) => ({ fileId, message })),
      uploaded: this.uploaded,
    });
  }
}
