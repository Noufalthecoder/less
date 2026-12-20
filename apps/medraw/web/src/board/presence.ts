import type { Awareness } from 'y-protocols/awareness';

/** Twelve cursor colours; index N pairs with the CSS class .md-avatar.is-cN. */
export const PRESENCE_COLORS: readonly { background: string; stroke: string }[] = [
  { background: '#0B6E78', stroke: '#07484f' },
  { background: '#2563eb', stroke: '#1e40af' },
  { background: '#7c3aed', stroke: '#5b21b6' },
  { background: '#db2777', stroke: '#9d174d' },
  { background: '#dc2626', stroke: '#991b1b' },
  { background: '#ea580c', stroke: '#9a3412' },
  { background: '#ca8a04', stroke: '#854d0e' },
  { background: '#16a34a', stroke: '#166534' },
  { background: '#0891b2', stroke: '#155e75' },
  { background: '#4f46e5', stroke: '#3730a3' },
  { background: '#c026d3', stroke: '#86198f' },
  { background: '#475569', stroke: '#1e293b' },
];

export function colorIndexFor(userId: string): number {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) >>> 0;
  return h % PRESENCE_COLORS.length;
}

export interface Person {
  id: string;
  name: string;
  colorIndex: number;
  isMe: boolean;
  /** Asked everyone to follow their view (Present). */
  presenting?: boolean;
}

/** What someone is looking at: the scene point at the centre of their screen, and their zoom. */
export interface View {
  cx: number;
  cy: number;
  zoom: number;
}

export interface CursorPayload {
  pointer: { x: number; y: number; tool: 'pointer' | 'laser' };
  button: 'down' | 'up';
}

export interface RemoteCollaborator {
  id: string;
  username: string;
  color: { background: string; stroke: string };
  pointer?: CursorPayload['pointer'];
  button?: CursorPayload['button'];
  selectedElementIds?: Record<string, true>;
}

interface PresenceState {
  user?: { id?: string; name?: string; color?: number };
  pointer?: CursorPayload['pointer'];
  button?: CursorPayload['button'];
  selectedElementIds?: Record<string, true>;
  editingTextId?: string | null;
  view?: View;
  presenting?: boolean;
}

const CURSOR_INTERVAL_MS = 60;
const VIEW_INTERVAL_MS = 80;

/**
 * Live presence over Yjs awareness: who is here, their cursors and selections.
 * Never stored. Cursor updates are throttled; the trailing position is always sent.
 */
export class Presence {
  private lastSent = 0;
  private pending: CursorPayload | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastSelection: unknown = null;
  private editingTextId: string | null = null;
  private destroyed = false;
  private presenting = false;
  private viewSent = 0;
  private viewPending: View | null = null;
  private viewTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly onChange: () => void;

  constructor(
    private readonly awareness: Awareness,
    private readonly me: { id: string; name: string },
    private readonly render: (
      collaborators: Map<string, RemoteCollaborator>,
      people: Person[],
      alsoTyping: string[],
      views: Map<string, View>,
    ) => void,
  ) {
    awareness.setLocalStateField('user', { id: me.id, name: me.name, color: colorIndexFor(me.id) });
    this.onChange = () => this.publish();
    awareness.on('change', this.onChange);
    this.publish();
  }

  destroy() {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.viewTimer) clearTimeout(this.viewTimer);
    this.awareness.off('change', this.onChange);
  }

  /** Share this user's view (throttled; the trailing view is always sent) so others can follow it. */
  setView(view: View) {
    if (this.destroyed) return;
    this.viewPending = view;
    const wait = VIEW_INTERVAL_MS - (Date.now() - this.viewSent);
    if (wait <= 0) this.flushView();
    else if (!this.viewTimer) this.viewTimer = setTimeout(() => this.flushView(), wait);
  }

  /** Present: ask everyone on the board to follow this user's view. */
  setPresenting(on: boolean) {
    if (this.destroyed || on === this.presenting) return;
    this.presenting = on;
    this.awareness.setLocalStateField('presenting', on);
  }

  private flushView() {
    this.viewTimer = null;
    if (!this.viewPending || this.destroyed) return;
    this.viewSent = Date.now();
    this.awareness.setLocalStateField('view', this.viewPending);
    this.viewPending = null;
  }

  setCursor(payload: CursorPayload) {
    if (this.destroyed) return;
    this.pending = payload;
    const wait = CURSOR_INTERVAL_MS - (Date.now() - this.lastSent);
    if (wait <= 0) {
      this.flushCursor();
    } else if (!this.timer) {
      this.timer = setTimeout(() => this.flushCursor(), wait);
    }
  }

  setSelection(selectedElementIds: Readonly<Record<string, boolean>>) {
    if (this.destroyed || selectedElementIds === this.lastSelection) return;
    this.lastSelection = selectedElementIds;
    this.awareness.setLocalStateField('selectedElementIds', selectedElementIds);
  }

  /** Text box this user is typing in; drives the "also typing" soft lock (C4). */
  setEditingText(elementId: string | null) {
    if (this.destroyed || elementId === this.editingTextId) return;
    this.editingTextId = elementId;
    this.awareness.setLocalStateField('editingTextId', elementId);
    this.publish();
  }

  private flushCursor() {
    this.timer = null;
    if (!this.pending || this.destroyed) return;
    this.lastSent = Date.now();
    this.awareness.setLocalStateField('pointer', this.pending.pointer);
    this.awareness.setLocalStateField('button', this.pending.button);
    this.pending = null;
  }

  private publish() {
    if (this.destroyed) return;
    const collaborators = new Map<string, RemoteCollaborator>();
    const people = new Map<string, Person>();
    const alsoTyping = new Set<string>();
    const views = new Map<string, View>();
    people.set(this.me.id, { id: this.me.id, name: this.me.name, colorIndex: colorIndexFor(this.me.id), isMe: true, presenting: this.presenting });
    for (const [clientId, raw] of this.awareness.getStates()) {
      const state = raw as PresenceState;
      const id = state.user?.id;
      if (!id) continue;
      const colorIndex = colorIndexFor(id);
      const name = state.user?.name ?? 'Someone';
      if (clientId === this.awareness.clientID) continue;
      const existing = people.get(id);
      if (!existing) people.set(id, { id, name, colorIndex, isMe: false, presenting: !!state.presenting });
      else if (state.presenting) existing.presenting = true;
      if (state.view && id !== this.me.id) views.set(id, state.view);
      if (this.editingTextId && state.editingTextId === this.editingTextId) alsoTyping.add(name);
      collaborators.set(String(clientId), {
        id,
        username: name,
        color: PRESENCE_COLORS[colorIndex],
        pointer: state.pointer,
        button: state.button,
        selectedElementIds: state.selectedElementIds,
      });
    }
    this.render(collaborators, [...people.values()], [...alsoTyping], views);
  }
}
