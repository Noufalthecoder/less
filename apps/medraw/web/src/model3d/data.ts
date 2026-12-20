/** Shared state of one 3D model element. Lives in the Excalidraw element's customData (synced through Yjs). */
export type Vec3 = [number, number, number];

export interface CameraState {
  position: Vec3;
  target: Vec3;
  zoom: number;
}

export interface Pin {
  id: string;
  /** Point on the surface in the model's own coordinates, so it stays attached as anyone rotates. */
  point: Vec3;
  label: string;
  authorId: string;
}

export interface Model3DData {
  kind: 'model3d';
  /** "builtin:<id>" for bundled placeholder models, "asset:<uuid>" for uploaded .glb files. */
  modelId: string;
  title: string;
  camera: CameraState;
  pins: Pin[];
  /** Names of structures switched off for everyone (peel layers away to show what is underneath). */
  hidden: string[];
  /** Licence credit of the model, kept with the element so it is always shown, even offline. */
  credit: string;
}

export const MODEL_LINK_PREFIX = 'medraw-model3d:';
const PIN_KEY = 'pin:';
export const MAX_PINS = 100;
export const MAX_LABEL = 80;
export const MAX_HIDDEN = 600;
const MAX_PART_NAME = 160;
const MAX_CREDIT = 300;
export const DEFAULT_CAMERA: CameraState = { position: [0, 0.35, 3.4], target: [0, 0, 0], zoom: 1 };
const MODEL_ID = /^(builtin:[a-z0-9-]{1,40}|asset:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export const modelLink = (modelId: string) => `${MODEL_LINK_PREFIX}${modelId}`;

/** The only embeds medraw allows are its own 3D models; every outside link is refused. */
export const isModelLink = (link: string | null | undefined): boolean =>
  typeof link === 'string' && link.startsWith(MODEL_LINK_PREFIX) && MODEL_ID.test(link.slice(MODEL_LINK_PREFIX.length));

function vec3(v: unknown, limit: number): Vec3 | null {
  if (!Array.isArray(v) || v.length !== 3) return null;
  const out = v.map(Number);
  return out.every((n) => Number.isFinite(n) && Math.abs(n) <= limit) ? (out as Vec3) : null;
}

export function cleanLabel(raw: unknown): string {
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL);
}

export function parseCamera(raw: unknown): CameraState {
  const c = (raw ?? {}) as Partial<Record<keyof CameraState, unknown>>;
  const position = vec3(c.position, 1000);
  const target = vec3(c.target, 1000);
  const zoom = Number(c.zoom);
  if (!position || !target) return DEFAULT_CAMERA;
  const distance = Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2]);
  if (distance < 0.05) return DEFAULT_CAMERA;
  return { position, target, zoom: Number.isFinite(zoom) && zoom > 0.05 && zoom < 50 ? zoom : 1 };
}

/** Reads customData written by any client; returns null unless it is a well-formed model element. */
export function parseModelData(raw: unknown): Model3DData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (d.kind !== 'model3d' || typeof d.modelId !== 'string' || !MODEL_ID.test(d.modelId)) return null;
  // Pins live under one key each ("pin:<id>") so two people pinning at once both keep theirs.
  // A "pins" array is the older whole-list form and is still read.
  const candidates: unknown[] = Array.isArray(d.pins) ? d.pins.slice(0, MAX_PINS * 2) : [];
  for (const key of Object.keys(d).sort()) {
    if (key.startsWith(PIN_KEY) && candidates.length < MAX_PINS * 4) {
      candidates.push({ ...((d[key] ?? {}) as object), id: key.slice(PIN_KEY.length) });
    }
  }
  const pins: Pin[] = [];
  const seen = new Set<string>();
  for (const p of candidates) {
    const pin = (p ?? {}) as Record<string, unknown>;
    const point = vec3(pin.point, 1e6);
    const id = typeof pin.id === 'string' ? pin.id.slice(0, 64) : '';
    const label = cleanLabel(pin.label);
    if (!point || !id || !label || seen.has(id) || pins.length >= MAX_PINS) continue;
    seen.add(id);
    pins.push({ id, point, label, authorId: typeof pin.authorId === 'string' ? pin.authorId.slice(0, 64) : '' });
  }
  const hidden: string[] = [];
  for (const name of Array.isArray(d.hidden) ? d.hidden.slice(0, MAX_HIDDEN * 2) : []) {
    if (typeof name !== 'string' || !name || name.length > MAX_PART_NAME || hidden.includes(name) || hidden.length >= MAX_HIDDEN) continue;
    hidden.push(name);
  }
  return {
    kind: 'model3d',
    modelId: d.modelId,
    title: cleanLabel(d.title) || '3D model',
    camera: parseCamera(d.camera),
    pins,
    hidden,
    credit: cleanText(d.credit, MAX_CREDIT),
  };
}

function cleanText(raw: unknown, max: number): string {
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** The shape stored on the element: one entry per independent piece of state (see parseModelData). */
export function toCustomData(data: Model3DData): Record<string, unknown> {
  const out: Record<string, unknown> = {
    kind: 'model3d',
    modelId: data.modelId,
    title: data.title,
    credit: data.credit,
    camera: data.camera,
    hidden: data.hidden,
  };
  for (const pin of data.pins) out[PIN_KEY + pin.id] = { point: pin.point, label: pin.label, authorId: pin.authorId };
  return out;
}

export function newModelData(modelId: string, title: string, credit = ''): Model3DData {
  return { kind: 'model3d', modelId, title: cleanLabel(title) || '3D model', camera: DEFAULT_CAMERA, pins: [], hidden: [],
    credit: cleanText(credit, MAX_CREDIT) };
}

/** Shows or hides structures by name; order is kept stable so identical choices produce identical data. */
export function withHidden(data: Model3DData, names: readonly string[]): Model3DData {
  const next = [...new Set(names.filter((n) => typeof n === 'string' && n.length > 0 && n.length <= MAX_PART_NAME))].sort().slice(0, MAX_HIDDEN);
  if (next.length === data.hidden.length && next.every((n, i) => n === data.hidden[i])) return data;
  return { ...data, hidden: next };
}

const round = (n: number) => Math.round(n * 10000) / 10000;
export const roundVec = (v: Vec3): Vec3 => [round(v[0]), round(v[1]), round(v[2])];

export function withCamera(data: Model3DData, camera: CameraState): Model3DData {
  return { ...data, camera: { position: roundVec(camera.position), target: roundVec(camera.target), zoom: round(camera.zoom) } };
}

export function withPin(data: Model3DData, pin: Pin): Model3DData {
  const label = cleanLabel(pin.label);
  if (!label || data.pins.length >= MAX_PINS || data.pins.some((p) => p.id === pin.id)) return data;
  return { ...data, pins: [...data.pins, { ...pin, label, point: roundVec(pin.point) }] };
}

export function withoutPin(data: Model3DData, pinId: string): Model3DData {
  return { ...data, pins: data.pins.filter((p) => p.id !== pinId) };
}

export function sameCamera(a: CameraState, b: CameraState, eps = 1e-3): boolean {
  const near = (x: number, y: number) => Math.abs(x - y) <= eps;
  return a.position.every((v, i) => near(v, b.position[i])) && a.target.every((v, i) => near(v, b.target[i])) && near(a.zoom, b.zoom);
}

/** Header check for a binary glTF 2.0 file, same rule as the backend. */
export function isGlb(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 20) return false;
  const view = new DataView(bytes);
  return view.getUint32(0, true) === 0x46546c67 && view.getUint32(4, true) === 2 && view.getUint32(8, true) === bytes.byteLength;
}
