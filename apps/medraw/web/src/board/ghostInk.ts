import type { Awareness } from 'y-protocols/awareness';
import { compareByIndex, LOCAL_PREVIEW_PREFIX, type SceneAdapter, type SceneElement } from './binding';
import { safeGhost } from './sanitize';

/** Scene ids with this prefix are previews of other people's in-progress strokes; never synced or stored. */
export const GHOST_PREFIX = LOCAL_PREVIEW_PREFIX;
export const isGhostId = (id: string) => id.startsWith(GHOST_PREFIX);

const SEND_INTERVAL_MS = 70;
const MAX_POINTS = 400;
const GHOST_TYPES = new Set(['freedraw', 'line', 'arrow', 'rectangle', 'ellipse', 'diamond']);
const COPIED = ['type', 'x', 'y', 'width', 'height', 'angle', 'strokeColor', 'backgroundColor', 'fillStyle', 'strokeWidth',
  'strokeStyle', 'roughness', 'roundness', 'points', 'pressures', 'simulatePressure', 'startArrowhead', 'endArrowhead',
  'elbowed', 'lastCommittedPoint'] as const;

interface GhostPayload {
  /** Changes whenever the stroke grows, so receivers can skip identical states cheaply. */
  rev: number;
  fields: Record<string, unknown>;
}

function thin<T>(list: readonly T[]): T[] {
  if (list.length <= MAX_POINTS) return [...list];
  const step = list.length / MAX_POINTS;
  const out: T[] = [];
  for (let i = 0; i < MAX_POINTS; i++) out.push(list[Math.floor(i * step)]);
  out.push(list[list.length - 1]);
  return out;
}

/**
 * Streams the element being drawn over awareness so others see ink as it is laid down.
 * Only the finished element is written to the Y.Doc (by the binding) on pointer up.
 */
export class GhostInk {
  private rev = 0;
  private lastVersion: number | null = null;
  private lastSent = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: SceneElement | null = null;
  private active = false;
  private destroyed = false;
  private readonly rendered = new Map<number, number>();
  private readonly onChange: () => void;

  constructor(
    private readonly awareness: Awareness,
    private readonly scene: SceneAdapter,
  ) {
    this.onChange = () => this.renderRemote();
    awareness.on('change', this.onChange);
    this.renderRemote();
  }

  destroy() {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    this.awareness.off('change', this.onChange);
  }

  /** Call from onChange with the element currently being created, or null when the gesture ended. */
  publishLocal(newElement: SceneElement | null | undefined) {
    if (this.destroyed) return;
    if (!newElement || !GHOST_TYPES.has(String(newElement.type))) {
      this.pending = null;
      if (this.active) {
        this.active = false;
        this.lastVersion = null;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        this.awareness.setLocalStateField('ghost', null);
      }
      return;
    }
    if (newElement.version === this.lastVersion) return;
    this.lastVersion = newElement.version;
    this.pending = newElement;
    const wait = SEND_INTERVAL_MS - (Date.now() - this.lastSent);
    if (wait <= 0) this.send();
    else if (!this.timer) this.timer = setTimeout(() => this.send(), wait);
  }

  private send() {
    this.timer = null;
    const el = this.pending;
    if (!el || this.destroyed) return;
    this.pending = null;
    this.lastSent = Date.now();
    this.active = true;
    const fields: Record<string, unknown> = {};
    for (const key of COPIED) if (el[key] !== undefined) fields[key] = el[key];
    if (Array.isArray(fields.points)) fields.points = thin(fields.points as unknown[]);
    if (Array.isArray(fields.pressures)) fields.pressures = thin(fields.pressures as unknown[]);
    const payload: GhostPayload = { rev: ++this.rev, fields };
    this.awareness.setLocalStateField('ghost', payload);
  }

  private renderRemote() {
    if (this.destroyed) return;
    const wanted = new Map<number, GhostPayload>();
    for (const [clientId, state] of this.awareness.getStates()) {
      if (clientId === this.awareness.clientID) continue;
      const ghost = (state as { ghost?: GhostPayload | null }).ghost;
      if (ghost && typeof ghost.rev === 'number' && ghost.fields && typeof ghost.fields === 'object') {
        wanted.set(clientId, ghost);
      }
    }
    let dirty = wanted.size !== this.rendered.size;
    if (!dirty) {
      for (const [clientId, ghost] of wanted) {
        if (this.rendered.get(clientId) !== ghost.rev) {
          dirty = true;
          break;
        }
      }
    }
    if (!dirty) return;
    const current = this.scene.getElementsIncludingDeleted();
    const real = current.filter((e) => !isGhostId(e.id));
    const previous = new Map(current.filter((e) => isGhostId(e.id)).map((e) => [e.id, e]));
    const ordered = [...real].sort(compareByIndex);
    const top = ordered.length > 0 ? ordered[ordered.length - 1].index ?? null : null;
    const ghosts: SceneElement[] = [];
    this.rendered.clear();
    for (const [clientId, ghost] of wanted) {
      const id = `${GHOST_PREFIX}${clientId}`;
      const before = previous.get(id);
      const safe = safeGhost(ghost.fields, id);
      this.rendered.set(clientId, ghost.rev);
      if (!safe) continue;
      ghosts.push({
        seed: 1,
        groupIds: [],
        frameId: null,
        boundElements: null,
        link: null,
        opacity: 100,
        ...safe,
        id,
        index: before?.index ?? (top ? `${top}~` : 'a0'),
        isDeleted: false,
        locked: true,
        version: (before?.version ?? 0) + 1,
        versionNonce: ghost.rev,
        updated: Date.now(),
      } as unknown as SceneElement);
    }
    this.scene.replaceElements([...ordered, ...ghosts]);
  }
}
