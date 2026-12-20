import * as Y from 'yjs';

/** Minimal element shape the binding needs; the real type is Excalidraw's element. */
export interface SceneElement {
  readonly id: string;
  readonly version: number;
  readonly versionNonce: number;
  readonly index?: string | null;
  readonly isDeleted?: boolean;
  readonly [field: string]: unknown;
}

/** Subset of Excalidraw app state used to know what the local user is in the middle of. */
export interface GestureState {
  newElement?: { id: string } | null;
  resizingElement?: { id: string } | null;
  editingTextElement?: { id: string } | null;
  editingLinearElement?: { elementId: string } | null;
  selectedLinearElement?: { elementId: string; isDragging?: boolean } | null;
  isResizing?: boolean;
  isRotating?: boolean;
  selectedElementsAreBeingDragged?: boolean;
  selectedElementIds?: Readonly<Record<string, boolean>>;
}

/** Adapter over the Excalidraw imperative API so the binding is testable without a DOM. */
export interface SceneAdapter {
  getElementsIncludingDeleted(): readonly SceneElement[];
  getGestureState(): GestureState;
  /** Must apply without recording history (CaptureUpdateAction.NEVER). */
  replaceElements(elements: SceneElement[]): void;
  /**
   * Checks and repairs an element that came from another client before it reaches the scene; null drops it.
   * Remote data is untrusted: a malformed element could crash every viewer of the board.
   */
  sanitize?(element: SceneElement): SceneElement | null;
}

type Fields = Record<string, unknown>;

/** Transaction origin for writes made by this device; remote observers ignore it. */
export const LOCAL_ORIGIN = { source: 'medraw-local-binding' } as const;

/** Derived per device, never shared: storing them would make every client fight over them. */
const LOCAL_ONLY_FIELDS = new Set(['version', 'versionNonce', 'updated']);

const REQUIRED_FIELDS = ['id', 'type', 'x', 'y'] as const;

/** Scene-only previews (other people's in-progress ink) carry this id prefix and are never synced. */
export const LOCAL_PREVIEW_PREFIX = 'ghost:';

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') {
    return Number.isNaN(a) && Number.isNaN(b);
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  if (Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!deepEqual((a as Fields)[k], (b as Fields)[k])) return false;
  }
  return true;
}

function cloneValue<T>(v: T): T {
  return v !== null && typeof v === 'object' ? structuredClone(v) : v;
}

/**
 * customData is stored one key per entry ("customData.camera", "customData.pin:abc", ...) instead of as one
 * value. Two people changing different entries of one element at the same moment (one rotates a 3D model
 * while another pins a label) then both keep their change, exactly like two fields of a shape (C1).
 */
const SPLIT_FIELD = 'customData';
const SPLIT_PREFIX = 'customData.';

const isPlainObject = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Element -> flat field map as written to Yjs. */
function sharedFields(el: SceneElement): Fields {
  const out: Fields = {};
  for (const key of Object.keys(el)) {
    const value = el[key];
    if (LOCAL_ONLY_FIELDS.has(key) || value === undefined) continue;
    if (key === SPLIT_FIELD && isPlainObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        if (v !== undefined) out[SPLIT_PREFIX + k] = v;
      }
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Flat field map from Yjs -> element fields. A whole-value customData written by an older client is merged in. */
function elementFields(flat: Fields): Fields {
  const out: Fields = {};
  let split: Fields | null = null;
  for (const [key, value] of Object.entries(flat)) {
    if (key.startsWith(SPLIT_PREFIX)) (split ??= {})[key.slice(SPLIT_PREFIX.length)] = value;
    else out[key] = value;
  }
  if (split) out[SPLIT_FIELD] = { ...(isPlainObject(out[SPLIT_FIELD]) ? (out[SPLIT_FIELD] as Fields) : {}), ...split };
  return out;
}

const isRemovable = (key: string) => key === SPLIT_FIELD || key.startsWith(SPLIT_PREFIX);

/** Fractional index first, id as tie-breaker: identical order on every device (C6). */
export function compareByIndex(a: SceneElement, b: SceneElement): number {
  const ia = a.index ?? '';
  const ib = b.index ?? '';
  if (ia !== ib) return ia < ib ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function randomNonce(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

/**
 * Two-way sync between an Excalidraw scene and a Y.Doc.
 * elements: Y.Map<id, Y.Map<field, value>>, one key per field, written as diffs against the
 * last synced snapshot so concurrent edits to different fields of one shape both survive (C1).
 */
export class ExcalidrawYjsBinding {
  readonly yElements: Y.Map<Y.Map<unknown>>;
  /** Per element: the local version after the last sync and the field values at that point. */
  private readonly synced = new Map<string, { version: number; fields: Fields }>();
  /** Remote changes to elements the user is mid-gesture on; applied when the gesture ends. */
  private readonly held = new Set<string>();
  private destroyed = false;
  private readOnly = false;
  /**
   * After a remote change Excalidraw may renumber z-order indices on its own. Those repairs are computed
   * identically by every client, so they must not be written back (they would ping-pong, C5/C6).
   */
  private repairWindow = false;
  private readonly observer: (events: Y.YEvent<any>[], txn: Y.Transaction) => void;

  private readonly incoming = new Set<string>();
  private incomingScheduled = false;

  /**
   * @param schedule Optional batching of remote changes: with 20 people editing, updates arrive hundreds of
   *   times a second, and repainting the scene for each one wastes work. Given a scheduler, everything that
   *   arrives before it fires is applied in one scene update. Without one, changes apply immediately.
   */
  constructor(
    private readonly doc: Y.Doc,
    private readonly scene: SceneAdapter,
    private readonly schedule?: (flush: () => void) => void,
  ) {
    this.yElements = doc.getMap('elements');
    this.observer = (events, txn) => {
      if (txn.origin === LOCAL_ORIGIN || this.destroyed) return;
      const touched = this.schedule ? this.incoming : new Set<string>();
      for (const e of events) {
        if (e.target === this.yElements) {
          for (const key of (e as Y.YMapEvent<unknown>).keysChanged) touched.add(key);
        } else {
          const first = e.path[0];
          if (typeof first === 'string') touched.add(first);
        }
      }
      if (!this.schedule) {
        this.applyRemote(touched);
      } else if (!this.incomingScheduled) {
        this.incomingScheduled = true;
        this.schedule(() => this.flushIncoming());
      }
    };
    this.yElements.observeDeep(this.observer);
    this.applyRemote(new Set(this.yElements.keys()), true);
  }

  destroy() {
    this.destroyed = true;
    this.yElements.unobserveDeep(this.observer);
  }

  /** Applies every remote change received since the last flush as one scene update. */
  flushIncoming() {
    this.incomingScheduled = false;
    if (this.destroyed || this.incoming.size === 0) return;
    const ids = new Set(this.incoming);
    this.incoming.clear();
    this.applyRemote(ids);
  }

  /** A view-only device never writes: not edits (it has none) and not locally computed repairs either. */
  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly;
  }

  /** Call from Excalidraw onChange. Writes only fields that changed since the last sync, in one transaction. */
  onLocalChange(elements: readonly SceneElement[], gesture: GestureState) {
    if (this.destroyed) return;
    const repairing = this.repairWindow;
    this.repairWindow = false;
    if (this.readOnly) {
      if (this.held.size > 0) this.flushHeld(gesture);
      return;
    }
    const inProgress = gesture.newElement?.id ?? null;
    const writes: { el: SceneElement; diff: Fields; removed: string[]; fields: Fields }[] = [];
    for (const el of elements) {
      if (el.id.startsWith(LOCAL_PREVIEW_PREFIX)) continue;
      const prev = this.synced.get(el.id);
      if (prev && prev.version === el.version) continue;
      if (el.id === inProgress) continue;
      const fields = sharedFields(el);
      const diff: Fields = {};
      let any = false;
      for (const key of Object.keys(fields)) {
        if (!prev || !deepEqual(prev.fields[key], fields[key])) {
          diff[key] = fields[key];
          any = true;
        }
      }
      // Entries that disappeared (a removed pin, a whole-value customData from an older client).
      const removed = prev ? Object.keys(prev.fields).filter((k) => isRemovable(k) && !(k in fields)) : [];
      const keys = any ? Object.keys(diff) : [];
      if ((!any && removed.length === 0) || (repairing && prev && removed.length === 0 && keys.length === 1 && keys[0] === 'index')) {
        this.synced.set(el.id, { version: el.version, fields: prev ? prev.fields : fields });
        continue;
      }
      writes.push({ el, diff, removed, fields });
    }
    if (writes.length > 0) {
      this.doc.transact(() => {
        for (const { el, diff, removed, fields } of writes) {
          let ym = this.yElements.get(el.id);
          if (!ym) {
            ym = new Y.Map<unknown>();
            for (const [k, v] of Object.entries(diff)) ym.set(k, cloneValue(v));
            this.yElements.set(el.id, ym);
            continue;
          }
          // Upgrading a whole-value customData: write every entry as its own key before dropping the old one,
          // so nothing that lived only inside it is lost.
          const upgrading = ym.has(SPLIT_FIELD) && !(SPLIT_FIELD in fields);
          const toWrite = upgrading
            ? { ...Object.fromEntries(Object.entries(fields).filter(([k]) => k.startsWith(SPLIT_PREFIX))), ...diff }
            : diff;
          for (const [k, v] of Object.entries(toWrite)) ym.set(k, cloneValue(v));
          for (const k of removed) if (ym.has(k)) ym.delete(k);
          if (upgrading && ym.has(SPLIT_FIELD)) ym.delete(SPLIT_FIELD);
        }
      }, LOCAL_ORIGIN);
      for (const { el, diff, removed } of writes) {
        // Only the changed entries are copied; everything else keeps the previous snapshot's values.
        const merged = { ...(this.synced.get(el.id)?.fields ?? {}), ...cloneFields(diff) };
        for (const k of removed) delete merged[k];
        this.synced.set(el.id, { version: el.version, fields: merged });
      }
    }
    if (this.held.size > 0) this.flushHeld(gesture);
  }

  /** Call on pointer up / blur: applies remote changes that were held during the gesture. */
  flushHeld(gesture: GestureState = this.scene.getGestureState()) {
    if (this.held.size === 0 || this.destroyed) return;
    const busy = busyIds(gesture);
    const ready = [...this.held].filter((id) => !busy.has(id));
    if (ready.length === 0) return;
    ready.forEach((id) => this.held.delete(id));
    this.applyRemote(new Set(ready));
  }

  private applyRemote(ids: Set<string>, initial = false) {
    if (ids.size === 0) return;
    const busy = initial ? new Set<string>() : busyIds(this.scene.getGestureState());
    const current = this.scene.getElementsIncludingDeleted();
    const byId = new Map<string, SceneElement>(current.map((e) => [e.id, e]));
    let changed = false;
    let reorder = false;
    for (const id of ids) {
      if (busy.has(id)) {
        this.held.add(id);
        continue;
      }
      const ym = this.yElements.get(id);
      if (!(ym instanceof Y.Map)) continue;
      const stored = ym.toJSON() as Fields;
      if (!REQUIRED_FIELDS.every((f) => stored[f] !== undefined) || stored.id !== id) continue;
      const shaped = elementFields(stored);
      // Canonical flat form (what this client would write for the same element), used for all comparisons.
      const fields = sharedFields(shaped as unknown as SceneElement);
      const local = byId.get(id);
      const syncedLocal = this.synced.get(id);
      if (!initial && local && (!syncedLocal || syncedLocal.version !== local.version)) {
        // Local edit not yet written (onChange pending): write it first, then apply.
        this.held.add(id);
        continue;
      }
      if (local && deepEqual(sharedFields(local), fields)) {
        this.synced.set(id, { version: local.version, fields: cloneFields(fields) });
        continue;
      }
      const version = (local?.version ?? 0) + 1;
      const raw = { ...shaped, version, versionNonce: randomNonce(), updated: Date.now() } as unknown as SceneElement;
      const el = this.scene.sanitize ? this.scene.sanitize(raw) : raw;
      if (!el) continue;
      if (!local || local.index !== el.index) reorder = true;
      byId.set(id, el);
      this.synced.set(id, { version: el.version, fields: cloneFields(fields) });
      changed = true;
    }
    if (changed) {
      this.repairWindow = true;
      // Sorting 2,000 elements per update is only needed when something was added or changed layer.
      this.scene.replaceElements(reorder ? [...byId.values()].sort(compareByIndex) : current.map((e) => byId.get(e.id)!));
    }
  }
}

function cloneFields(f: Fields): Fields {
  const out: Fields = {};
  for (const [k, v] of Object.entries(f)) out[k] = cloneValue(v);
  return out;
}

export function busyIds(g: GestureState): Set<string> {
  const ids = new Set<string>();
  if (g.newElement) ids.add(g.newElement.id);
  if (g.resizingElement) ids.add(g.resizingElement.id);
  if (g.editingTextElement) ids.add(g.editingTextElement.id);
  if (g.editingLinearElement) ids.add(g.editingLinearElement.elementId);
  if (g.selectedLinearElement?.isDragging) ids.add(g.selectedLinearElement.elementId);
  if ((g.selectedElementsAreBeingDragged || g.isResizing || g.isRotating) && g.selectedElementIds) {
    for (const [id, on] of Object.entries(g.selectedElementIds)) if (on) ids.add(id);
  }
  return ids;
}
