import { api } from '../api/client';
import { isGlb } from './data';

export interface CatalogModel {
  modelId: string;
  title: string;
  /** library = curated medical library, uploaded = this hospital's own .glb, sample = built-in simple shapes. */
  source: 'library' | 'uploaded' | 'sample';
  category: string;
  bytes: number;
  keywords: string[];
  parts: number | null;
  /** Licence credit to show wherever the model is used. */
  credit: string;
  license: string | null;
  sourceUrl: string | null;
  thumbnailAssetId: string | null;
}

interface ManifestEntry {
  id: string;
  title: string;
  bytes: number;
  keywords?: Record<string, string[]>;
}

export const MAX_MODEL_BYTES = 25 * 1024 * 1024;

/**
 * Models that can be placed on a board: the medical library and this hospital's uploads from the server.
 * The built-in simple shapes are offered only when the library is empty (fresh local install).
 */
export async function listModels(signal?: AbortSignal): Promise<CatalogModel[]> {
  const stored = (await api.models(signal)).map((m): CatalogModel => ({
    modelId: `asset:${m.id}`,
    title: m.title,
    source: m.source,
    category: m.category ?? (m.source === 'library' ? 'Anatomy' : 'Imported'),
    bytes: m.byteSize,
    keywords: m.keywords ?? [],
    parts: m.parts,
    credit: m.attribution ?? '',
    license: m.license,
    sourceUrl: m.sourceUrl,
    thumbnailAssetId: m.thumbnailAssetId,
  }));
  if (stored.some((m) => m.source === 'library')) return stored;
  const manifest = await fetch('/models/models.json', { signal }).then((r) => (r.ok ? (r.json() as Promise<ManifestEntry[]>) : []));
  const samples = manifest.map((m): CatalogModel => ({
    modelId: `builtin:${m.id}`,
    title: m.title,
    source: 'sample',
    category: 'Simple shapes',
    bytes: m.bytes,
    keywords: Object.values(m.keywords ?? {}).flat(),
    parts: null,
    credit: '',
    license: null,
    sourceUrl: null,
    thumbnailAssetId: null,
  }));
  return [...samples, ...stored];
}

const cache = new Map<string, Promise<ArrayBuffer>>();
const cachedSizes = new Map<string, number>();
/** Downloaded model files kept for reuse. Beyond this the least recently used are dropped (and re-fetched if needed). */
const MAX_CACHED_BYTES = 80 * 1024 * 1024;

/** Downloads a model once and reuses it; a failed download is not cached so it can be retried. */
export function loadModelBytes(modelId: string): Promise<ArrayBuffer> {
  let pending = cache.get(modelId);
  if (pending) {
    cache.delete(modelId);
    cache.set(modelId, pending);
    return pending;
  }
  pending = fetchBytes(modelId).then((bytes) => {
    if (!isGlb(bytes)) throw new Error('This file is not a valid .glb model');
    cachedSizes.set(modelId, bytes.byteLength);
    let total = 0;
    for (const size of cachedSizes.values()) total += size;
    for (const oldest of cache.keys()) {
      if (total <= MAX_CACHED_BYTES || oldest === modelId) break;
      total -= cachedSizes.get(oldest) ?? 0;
      cache.delete(oldest);
      cachedSizes.delete(oldest);
    }
    return bytes;
  });
  cache.set(modelId, pending);
  pending.catch(() => {
    cache.delete(modelId);
    cachedSizes.delete(modelId);
  });
  return pending;
}

async function fetchBytes(modelId: string): Promise<ArrayBuffer> {
  if (modelId.startsWith('builtin:')) {
    const res = await fetch(`/models/${encodeURIComponent(modelId.slice('builtin:'.length))}.glb`);
    if (!res.ok) throw new Error('Sample model not found');
    return res.arrayBuffer();
  }
  return api.assetBytes(modelId.slice('asset:'.length));
}

const thumbs = new Map<string, Promise<string>>();

/** Object URL of a stored thumbnail (fetched with the user's token, cached for the page). */
export function loadThumbnail(assetId: string): Promise<string> {
  let pending = thumbs.get(assetId);
  if (!pending) {
    pending = api.assetBlob(assetId).then((blob) => URL.createObjectURL(blob));
    thumbs.set(assetId, pending);
    pending.catch(() => thumbs.delete(assetId));
  }
  return pending;
}

/** Client-side check before upload, mirroring the server rule, for an immediate clear message. */
export async function checkGlbFile(file: File): Promise<string | null> {
  if (file.size > MAX_MODEL_BYTES) return 'This model is larger than 25 MB.';
  if (!isGlb(await file.arrayBuffer())) return 'Only .glb (binary glTF 2.0) files can be imported.';
  return null;
}
