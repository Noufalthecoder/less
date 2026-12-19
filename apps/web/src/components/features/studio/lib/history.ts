"use client";

import * as React from "react";

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  /** Key + time of the last push, so rapid typing in one block coalesces into a single step. */
  lastKey: string | null;
  lastAt: number;
}

const LIMIT = 100;
const COALESCE_MS = 900;

export interface Undoable<T> {
  value: T;
  /** Record a new state. Pushes with the same `coalesceKey` within ~1s merge into one undo step. */
  set: (next: T, coalesceKey?: string) => void;
  /** Replace the whole history (e.g. when loading another version). */
  reset: (next: T) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function pushHistory<T>(s: HistoryState<T>, next: T, key: string | null, now: number): HistoryState<T> {
  if (Object.is(next, s.present)) return s;
  const coalesce = key !== null && key === s.lastKey && now - s.lastAt < COALESCE_MS;
  return {
    past: coalesce ? s.past : [...s.past, s.present].slice(-LIMIT),
    present: next,
    future: [],
    lastKey: key,
    lastAt: now,
  };
}

export function useUndoable<T>(initial: T): Undoable<T> {
  const [s, setS] = React.useState<HistoryState<T>>({ past: [], present: initial, future: [], lastKey: null, lastAt: 0 });

  const set = React.useCallback(
    (next: T, coalesceKey?: string) => setS((cur) => pushHistory(cur, next, coalesceKey ?? null, Date.now())),
    [],
  );
  const reset = React.useCallback((next: T) => setS({ past: [], present: next, future: [], lastKey: null, lastAt: 0 }), []);
  const undo = React.useCallback(
    () =>
      setS((cur) =>
        cur.past.length
          ? { past: cur.past.slice(0, -1), present: cur.past[cur.past.length - 1] as T, future: [cur.present, ...cur.future], lastKey: null, lastAt: 0 }
          : cur,
      ),
    [],
  );
  const redo = React.useCallback(
    () =>
      setS((cur) =>
        cur.future.length
          ? { past: [...cur.past, cur.present], present: cur.future[0] as T, future: cur.future.slice(1), lastKey: null, lastAt: 0 }
          : cur,
      ),
    [],
  );

  return { value: s.present, set, reset, undo, redo, canUndo: s.past.length > 0, canRedo: s.future.length > 0 };
}
