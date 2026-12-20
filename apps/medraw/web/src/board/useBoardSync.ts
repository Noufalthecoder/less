import { CaptureUpdateAction, newElementWith, restoreElements } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { HocuspocusProvider, HocuspocusProviderWebsocket, WebSocketStatus } from '@hocuspocus/provider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IndexeddbPersistence } from 'y-indexeddb';
import * as Y from 'yjs';
import { api as backend } from '../api/client';
import { ApiError } from '../api/http';
import type { User } from '../api/types';
import { session } from '../auth/session';
import { CanvasMetadataStripper } from '../integrations/metadataStripper';
import { CLIENT_SCHEMA_VERSION, docNameFor, parseServerMessage } from '../sync/protocol';
import { ExcalidrawYjsBinding, LOCAL_ORIGIN, type GestureState, type SceneAdapter, type SceneElement } from './binding';
import { ModelCameraPresence } from '../model3d/cameraPresence';
import { GhostInk } from './ghostInk';
import { ImageSync, type ImageScene, type ImageState } from './imageSync';
import { Presence, type CursorPayload, type Person, type View } from './presence';
import { isSafeElement } from './sanitize';
import { SyncStatusTracker, type SyncPill } from './syncStatus';
import { createUploadQueue } from './uploadQueue';
import { sha256Hex, randomId } from '../util/ids';

export type BoardNotice = 'forbidden' | 'outdated-client' | 'deleted' | 'full' | null;

export interface BoardSync {
  pill: SyncPill;
  people: Person[];
  readOnly: boolean;
  notice: BoardNotice;
  ready: boolean;
  /** Names of other people typing in the same text box as this user. */
  alsoTyping: string[];
  /** Live camera stream for 3D models on this board (null until connected). */
  modelCameras: ModelCameraPresence | null;
  /** Upload progress of images added on this device. */
  images: ImageState;
  retryImages: () => void;
  /** Excalidraw's generateIdForFile hook: content hash as id (same picture twice = one file). */
  registerImageFile: (file: File) => Promise<string>;
  onPointerUpdate: (payload: CursorPayload) => void;
  /** Share this user's view so others can follow it. */
  setView: (view: View) => void;
  /** Present: ask everyone to follow this user's view. */
  setPresenting: (on: boolean) => void;
  /** Latest view of everyone else, by person id; called on every change. Returns an unsubscribe. */
  subscribeViews: (fn: (views: Map<string, View>) => void) => () => void;
}

function syncUrl(): string {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/sync`;
}

const NO_IMAGES: ImageState = { uploading: 0, waiting: 0, failed: [], uploaded: 0 };

function imageScene(api: ExcalidrawImperativeAPI): ImageScene {
  return {
    getFiles: () => api.getFiles() as never,
    addFiles: (files) => api.addFiles(files as never),
    getReferencedFileIds: () => {
      const ids: string[] = [];
      for (const el of api.getSceneElements()) {
        if (el.type === 'image' && el.fileId) ids.push(el.fileId);
      }
      return ids;
    },
    setImageStatus: (fileId, status) => {
      let changed = false;
      const next = api.getSceneElementsIncludingDeleted().map((el) => {
        if (el.type !== 'image' || el.fileId !== fileId || el.status === status) return el;
        changed = true;
        return newElementWith(el, { status });
      });
      if (changed) api.updateScene({ elements: next, captureUpdate: CaptureUpdateAction.NEVER });
    },
  };
}

/** Retrying cannot fix a refused file or missing permission; it can fix offline, timeouts and server errors. */
function isPermanentUploadError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500 && ![401, 408, 429].includes(error.status);
}

function sceneAdapter(api: ExcalidrawImperativeAPI): SceneAdapter {
  return {
    getElementsIncludingDeleted: () => api.getSceneElementsIncludingDeleted() as unknown as readonly SceneElement[],
    getGestureState: () => api.getAppState() as unknown as GestureState,
    replaceElements: (elements) => {
      // Excalidraw tracks the active embed (a 3D model in use) by object identity. A remote change replaces
      // the element object, so point the active embed at the new one or the model would stop taking input.
      const active = api.getAppState().activeEmbeddable;
      const replaced = active ? elements.find((el) => el.id === active.element.id) : undefined;
      const appState = replaced && (replaced as unknown) !== active!.element && !replaced.isDeleted
        ? ({ activeEmbeddable: { element: replaced, state: active!.state } } as never)
        : undefined;
      api.updateScene({ elements: elements as never, appState, captureUpdate: CaptureUpdateAction.NEVER });
    },
    sanitize: (element) => {
      if (!isSafeElement(element as unknown as Record<string, unknown>)) return null;
      try {
        // Excalidraw's own repair pass fills in anything optional that is missing.
        const [restored] = restoreElements([element as never], null, { refreshDimensions: false, repairBindings: false });
        return restored ? ({ ...restored, version: element.version, versionNonce: element.versionNonce } as unknown as SceneElement) : null;
      } catch {
        return null;
      }
    },
  };
}

/** If the browser's offline store cannot open (private mode, blocked storage), carry on without it. */
const OFFLINE_STORE_WAIT_MS = 4000;

/**
 * Wires one board: Y.Doc ⇄ IndexedDB (offline copy) ⇄ sync server, plus the Excalidraw binding,
 * presence and the saved/offline status. Everything is torn down when the board or API changes.
 */
export function useBoardSync(api: ExcalidrawImperativeAPI | null, boardId: string, user: User | null): BoardSync {
  const [pill, setPill] = useState<SyncPill>({ kind: 'connecting', unsent: 0 });
  const [people, setPeople] = useState<Person[]>([]);
  const [readOnly, setReadOnly] = useState(false);
  const [notice, setNotice] = useState<BoardNotice>(null);
  const [ready, setReady] = useState(false);
  const [alsoTyping, setAlsoTyping] = useState<string[]>([]);
  const [modelCameras, setModelCameras] = useState<ModelCameraPresence | null>(null);
  const [images, setImages] = useState<ImageState>(NO_IMAGES);
  const imageSyncRef = useRef<ImageSync | null>(null);
  const originalsRef = useRef(new Map<string, Blob>());
  const presenceRef = useRef<Presence | null>(null);
  const viewsRef = useRef<Map<string, View>>(new Map());
  const viewListeners = useRef(new Set<(views: Map<string, View>) => void>());
  const userId = user?.id ?? null;
  const userName = user?.displayName ?? null;

  useEffect(() => {
    if (!api || !userId || !userName) return;
    let disposed = false;
    const doc = new Y.Doc();
    const offline = new IndexeddbPersistence(`medraw:board:${boardId}`, doc);
    const tracker = new SyncStatusTracker(doc, `medraw:status:${boardId}`, (o) => o === LOCAL_ORIGIN, window.localStorage);
    const unsubPill = tracker.subscribe(setPill);
    let binding: ExcalidrawYjsBinding | null = null;
    let provider: HocuspocusProvider | null = null;
    let socket: HocuspocusProviderWebsocket | null = null;
    let presence: Presence | null = null;
    let ghost: GhostInk | null = null;
    let cameras: ModelCameraPresence | null = null;
    let imageSync: ImageSync | null = null;
    let authAttempts = 0;
    let gone = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const unsubChange = api.onChange((elements, appState) => {
      binding?.onLocalChange(elements as unknown as readonly SceneElement[], appState as unknown as GestureState);
      presence?.setSelection(appState.selectedElementIds);
      presence?.setEditingText(appState.editingTextElement?.id ?? null);
      ghost?.publishLocal(appState.newElement as unknown as SceneElement | null);
      imageSync?.onSceneChange();
    });
    const unsubPointerUp = api.onPointerUp(() => binding?.flushHeld());
    const onOffline = () => tracker.setBrowserOnline(false);
    const onOnline = () => {
      tracker.setBrowserOnline(true);
      imageSync?.retry();
    };
    tracker.setBrowserOnline(window.navigator.onLine);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    let started = false;
    let triedFreshToken = false;
    const applyReadOnly = (value: boolean) => {
      setReadOnly(value);
      tracker.setReadOnly(value);
      binding?.setReadOnly(value);
    };
    const start = () => {
      if (disposed || started) return;
      started = true;
      // Remote changes are applied at most once per frame's worth of time, however many arrive.
      binding = new ExcalidrawYjsBinding(doc, sceneAdapter(api), (flush) => window.setTimeout(flush, 16));
      if (import.meta.env.DEV) {
        // Test hook for Playwright; not present in production builds.
        (window as unknown as { __medraw?: unknown }).__medraw = {
          api,
          doc,
          docBytes: () => Y.encodeStateAsUpdate(doc).byteLength,
          refreshSession: () => {
            session.invalidate();
            return session.getAccessToken();
          },
        };
      }
      imageSync = new ImageSync({
        boardId,
        doc,
        scene: imageScene(api),
        transport: {
          upload: (blob, role) => backend.uploadImage(boardId, blob, role),
          download: (assetId) => backend.assetBlob(assetId),
        },
        stripper: new CanvasMetadataStripper(),
        queue: createUploadQueue(),
        originals: originalsRef.current,
        isPermanent: isPermanentUploadError,
        onState: (next) =>
          setImages((prev) =>
            prev.uploading === next.uploading && prev.waiting === next.waiting && prev.uploaded === next.uploaded &&
            prev.failed.length === next.failed.length && prev.failed.every((f, i) => f.fileId === next.failed[i].fileId)
              ? prev
              : next),
      });
      imageSyncRef.current = imageSync;
      void imageSync.start();
      setReady(true);
      tracker.start();
      socket = new HocuspocusProviderWebsocket({
        url: syncUrl(),
        delay: 1000,
        factor: 2,
        maxDelay: 30_000,
        minDelay: 1000,
        jitter: true,
        maxAttempts: 0,
      });
      provider = new HocuspocusProvider({
        websocketProvider: socket,
        name: docNameFor(boardId),
        document: doc,
        token: () => session.getAccessToken(),
        onStatus: ({ status }) => {
          if (status !== WebSocketStatus.Connected) tracker.setConnected(false);
        },
        onAuthenticated: () => {
          authAttempts = 0;
          triedFreshToken = false;
          imageSync?.retry();
          setNotice((n) => (n === 'forbidden' ? null : n));
          tracker.setConnected(true);
        },
        onAuthenticationFailed: ({ reason }) => {
          tracker.setConnected(false);
          if (gone) return;
          if (reason === 'forbidden') {
            session.invalidate();
            // A stale token looks the same as lost access: try once with a fresh one before believing it.
            if (!triedFreshToken) {
              triedFreshToken = true;
              retryTimer = setTimeout(() => void provider?.authenticate(), 300);
              return;
            }
            setNotice('forbidden');
            applyReadOnly(true);
            return;
          }
          // Server reachable but its backend is not: retry on the open socket with backoff.
          const delay = Math.min(30_000, 1000 * 2 ** authAttempts++) * (0.5 + Math.random() / 2);
          retryTimer = setTimeout(() => void provider?.authenticate(), delay);
        },
        onStateless: ({ payload }) => {
          const msg = parseServerMessage(payload);
          if (!msg) return;
          if (msg.type === 'hello') {
            const outdated = msg.schemaVersion > CLIENT_SCHEMA_VERSION;
            setNotice(outdated ? 'outdated-client' : null);
            applyReadOnly(msg.readOnly || outdated);
            tracker.markSaved(msg.savedSv);
          } else if (msg.type === 'saved') {
            tracker.markSaved(msg.sv);
          } else if (msg.type === 'save-failed') {
            tracker.markSaveFailed();
          } else if (msg.type === 'board-full') {
            setNotice('full');
            applyReadOnly(true);
          } else if (msg.type === 'board-gone') {
            gone = true;
            setNotice('deleted');
            applyReadOnly(true);
            provider?.detach();
          }
        },
      });
      provider.attach();
      if (provider.awareness) {
        presence = new Presence(provider.awareness, { id: userId, name: userName }, (collaborators, list, typing, views) => {
          api.updateScene({ collaborators: collaborators as never });
          // Cursor moves arrive many times a second; the avatar list only changes when someone joins, leaves, renames or presents.
          setPeople((prev) =>
            prev.length === list.length && prev.every((p, i) => p.id === list[i].id && p.name === list[i].name && !!p.presenting === !!list[i].presenting)
              ? prev
              : list);
          viewsRef.current = views;
          viewListeners.current.forEach((fn) => fn(views));
          setAlsoTyping((prev) => (prev.join('|') === typing.join('|') ? prev : typing));
        });
        presenceRef.current = presence;
        ghost = new GhostInk(provider.awareness, sceneAdapter(api));
        cameras = new ModelCameraPresence(provider.awareness);
        setModelCameras(cameras);
      }
    };

    offline.whenSynced.then(start, start);
    // whenSynced never settles when the store cannot be opened at all; the board must still start.
    const offlineFallback = setTimeout(start, OFFLINE_STORE_WAIT_MS);

    return () => {
      disposed = true;
      clearTimeout(offlineFallback);
      if (retryTimer) clearTimeout(retryTimer);
      presenceRef.current = null;
      unsubChange();
      unsubPointerUp();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      unsubPill();
      imageSync?.destroy();
      imageSyncRef.current = null;
      setImages(NO_IMAGES);
      ghost?.destroy();
      cameras?.destroy();
      setModelCameras(null);
      presence?.destroy();
      binding?.destroy();
      provider?.destroy();
      socket?.destroy();
      tracker.destroy();
      void offline.destroy();
      doc.destroy();
      setReady(false);
      setPeople([]);
      setAlsoTyping([]);
    };
  }, [api, boardId, userId, userName]);

  const retryImages = useCallback(() => imageSyncRef.current?.retry(), []);
  const onPointerUpdate = useCallback((payload: CursorPayload) => presenceRef.current?.setCursor(payload), []);
  const setView = useCallback((view: View) => presenceRef.current?.setView(view), []);
  const setPresenting = useCallback((on: boolean) => presenceRef.current?.setPresenting(on), []);
  const subscribeViews = useCallback((fn: (views: Map<string, View>) => void) => {
    viewListeners.current.add(fn);
    fn(viewsRef.current);
    return () => {
      viewListeners.current.delete(fn);
    };
  }, []);
  const registerImageFile = useCallback(async (file: File) => {
    const id = (await sha256Hex(await file.arrayBuffer())) ?? randomId().replace(/-/g, '');
    originalsRef.current.set(id, file);
    return id;
  }, []);

  return {
    pill,
    people,
    readOnly,
    notice,
    ready,
    alsoTyping,
    modelCameras,
    images,
    retryImages,
    registerImageFile,
    onPointerUpdate,
    setView,
    setPresenting,
    subscribeViews,
  };
}
