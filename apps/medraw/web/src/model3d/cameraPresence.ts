import type { Awareness } from 'y-protocols/awareness';
import { parseCamera, type CameraState } from './data';

const SEND_INTERVAL_MS = 60;

interface Wire {
  elementId: string;
  camera: CameraState;
  rev: number;
}

/**
 * Streams a model's camera over Yjs awareness while someone is rotating it, so others see the
 * rotation live. Never stored: the final view is written to the element once, on release.
 */
export class ModelCameraPresence {
  private rev = 0;
  private lastSent = 0;
  private pending: { elementId: string; camera: CameraState } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private active = false;
  private destroyed = false;
  private readonly seen = new Map<number, number>();
  private readonly listeners = new Map<string, Set<(camera: CameraState) => void>>();
  private readonly onChange: (change: { added: number[]; updated: number[]; removed: number[] }) => void;

  constructor(private readonly awareness: Awareness) {
    this.onChange = ({ added, updated, removed }) => {
      removed.forEach((id) => this.seen.delete(id));
      for (const clientId of [...added, ...updated]) {
        if (clientId === awareness.clientID) continue;
        const wire = (awareness.getStates().get(clientId) as { model3dCamera?: Wire | null } | undefined)?.model3dCamera;
        if (!wire || typeof wire.elementId !== 'string' || typeof wire.rev !== 'number') continue;
        if (this.seen.get(clientId) === wire.rev) continue;
        this.seen.set(clientId, wire.rev);
        const camera = parseCamera(wire.camera);
        this.listeners.get(wire.elementId)?.forEach((fn) => fn(camera));
      }
    };
    awareness.on('change', this.onChange);
  }

  destroy() {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    this.awareness.off('change', this.onChange);
    this.listeners.clear();
  }

  subscribe(elementId: string, fn: (camera: CameraState) => void): () => void {
    let set = this.listeners.get(elementId);
    if (!set) this.listeners.set(elementId, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
      if (set.size === 0) this.listeners.delete(elementId);
    };
  }

  publish(elementId: string, camera: CameraState) {
    if (this.destroyed) return;
    this.pending = { elementId, camera };
    const wait = SEND_INTERVAL_MS - (Date.now() - this.lastSent);
    if (wait <= 0) this.send();
    else if (!this.timer) this.timer = setTimeout(() => this.send(), wait);
  }

  /** Gesture ended: stop streaming. The committed view reaches others through the document. */
  clear() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
    if (this.active && !this.destroyed) {
      this.active = false;
      this.awareness.setLocalStateField('model3dCamera', null);
    }
  }

  private send() {
    this.timer = null;
    if (!this.pending || this.destroyed) return;
    const wire: Wire = { ...this.pending, rev: ++this.rev };
    this.pending = null;
    this.lastSent = Date.now();
    this.active = true;
    this.awareness.setLocalStateField('model3dCamera', wire);
  }
}
