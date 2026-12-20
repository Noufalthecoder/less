import { CaptureUpdateAction, Excalidraw, FONT_FAMILY, MainMenu, newElementWith, restoreElements } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import type { AppState, ExcalidrawImperativeAPI, NormalizedZoomValue } from '@excalidraw/excalidraw/types';
import { ArrowLeft, BedDouble, Box, Presentation } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { ApiError } from '../api/http';
import type { BoardDetail } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import type { View } from '../board/presence';
import { useBoardSync } from '../board/useBoardSync';
import { Logo } from '../components/AppHeader';
import { Avatars } from '../components/Avatars';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { NameButton } from '../components/NameButton';
import { StatusPill } from '../components/StatusPill';
import type { CatalogModel } from '../model3d/catalog';
import { isModelLink, modelLink, newModelData, parseModelData, toCustomData, type Model3DData } from '../model3d/data';
import { Model3DContext, type Model3DServices } from '../model3d/Model3DContext';
import { Model3DView } from '../model3d/Model3DView';
import { randomId } from '../util/ids';
import { ModelPickerModal } from '../model3d/ModelPickerModal';

/** Clinical default: clean "architect" lines, navy ink, white canvas. */
const INITIAL_DATA = {
  appState: {
    currentItemRoughness: 0,
    currentItemStrokeColor: '#0F1B2D',
    currentItemFontFamily: FONT_FAMILY.Nunito,
    viewBackgroundColor: '#ffffff',
  },
};

const UI_OPTIONS = {
  canvasActions: { loadScene: false, saveToActiveFile: false, toggleTheme: false },
  tools: { image: true },
};

const MODEL_SIZE = 440;

interface EmbeddableLike {
  id: string;
  link: string | null;
  customData?: unknown;
}

/** Excalidraw calls this for every embeddable element; only medraw 3D models get a view. */
function renderModel(element: EmbeddableLike, appState: AppState) {
  if (!isModelLink(element.link)) return null;
  const active = appState.activeEmbeddable?.element.id === element.id && appState.activeEmbeddable.state === 'active';
  return <Model3DView key={element.id} elementId={element.id} customData={element.customData} zoom={appState.zoom.value} active={active} />;
}

/** A model's internal link is not a web address; clicking it must not navigate anywhere. */
function ignoreModelLinks(element: { link: string | null }, event: { preventDefault(): void }) {
  if (isModelLink(element.link)) event.preventDefault();
}

function BoardTitle({ detail, canEdit, onRenamed }: { detail: BoardDetail; canEdit: boolean; onRenamed: (t: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(detail.board.title);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const next = value.trim();
    setEditing(false);
    if (!next || next === detail.board.title) return;
    try {
      const b = await api.renameBoard(detail.board.id, next);
      onRenamed(b.title);
    } catch {
      setValue(detail.board.title);
    }
  };

  if (editing) {
    return (
      <form onSubmit={save} className="md-title-form">
        <input className="hms-input md-title-input" value={value} maxLength={200} autoFocus aria-label="Board title"
          onChange={(e) => setValue(e.target.value)} onBlur={save} />
      </form>
    );
  }
  return (
    <button type="button" className="md-board-title" disabled={!canEdit} title={canEdit ? 'Rename board' : undefined}
      onClick={() => {
        setValue(detail.board.title);
        setEditing(true);
      }}>
      {detail.board.title}
    </button>
  );
}

export function BoardPage() {
  const { boardId = '' } = useParams();
  const { user } = useAuth();
  const [detail, setDetail] = useState<BoardDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [excalidraw, setExcalidraw] = useState<ExcalidrawImperativeAPI | null>(null);
  const sync = useBoardSync(detail ? excalidraw : null, boardId, user);

  // ---------------------------------------------------------------- Present / follow
  // ?present=1 opens the board presenting (everyone else follows this view); ?follow=1 follows whoever presents.
  const [params] = useSearchParams();
  const [presenting, setPresenting] = useState(params.get('present') === '1');
  /** Person id being followed, or "presenter" to follow whoever is presenting. */
  const [following, setFollowing] = useState<string | null>(params.get('follow') === '1' ? 'presenter' : null);
  const applyingUntil = useRef(0);
  const lastApplied = useRef('');
  const { subscribeViews, setView: shareView, setPresenting: sharePresenting, ready } = sync;
  const presenter = sync.people.find((p) => !p.isMe && p.presenting) ?? null;
  const followedId = following === 'presenter' ? presenter?.id ?? null : following;
  const followed = followedId ? sync.people.find((p) => p.id === followedId) ?? null : null;

  useEffect(() => {
    if (ready) sharePresenting(presenting);
  }, [ready, presenting, sharePresenting]);

  // Follow: put the followed person's view centre in the middle of this screen, at their zoom.
  useEffect(() => {
    if (!excalidraw || !followedId) return;
    lastApplied.current = '';
    return subscribeViews((views) => {
      const v = views.get(followedId);
      if (!v) return;
      const key = `${v.cx.toFixed(1)}:${v.cy.toFixed(1)}:${v.zoom.toFixed(3)}`;
      if (key === lastApplied.current) return; // awareness also changes for cursors; only move on a new view
      lastApplied.current = key;
      const st = excalidraw.getAppState();
      applyingUntil.current = performance.now() + 300;
      excalidraw.updateScene({
        appState: {
          scrollX: -(v.cx - st.width / (2 * v.zoom)),
          scrollY: -(v.cy - st.height / (2 * v.zoom)),
          zoom: { value: v.zoom as NormalizedZoomValue },
        },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    });
  }, [excalidraw, followedId, subscribeViews]);

  const onScrollChange = useCallback(
    (scrollX: number, scrollY: number, zoom: { value: number }) => {
      if (!excalidraw) return;
      const st = excalidraw.getAppState();
      const view: View = { cx: -scrollX + st.width / (2 * zoom.value), cy: -scrollY + st.height / (2 * zoom.value), zoom: zoom.value };
      shareView(view);
      // Moving the canvas yourself stops following (the banner offers to follow again).
      if (following && performance.now() > applyingUntil.current) setFollowing(null);
    },
    [excalidraw, shareView, following],
  );
  const [pickingModel, setPickingModel] = useState(false);
  const closePicker = useCallback(() => setPickingModel(false), []);
  const [privacyNoteSeen, setPrivacyNoteSeen] = useState(false);

  // Keyed on who the user is, not on the user object: a token refresh must never reload the board.
  const signedInId = user?.id ?? null;
  useEffect(() => {
    if (!signedInId) return;
    const ctl = new AbortController();
    setDetail((current) => (current && current.board.id === boardId ? current : null));
    setError(null);
    api.board(boardId, ctl.signal)
      .then(setDetail)
      .catch((e: Error) => {
        if (e.name === 'AbortError') return;
        setError(e instanceof ApiError && (e.status === 404 || e.status === 400) ? 'This board does not exist or was removed.' : e.message);
      });
    return () => ctl.abort();
  }, [boardId, signedInId]);

  useEffect(() => {
    document.title = detail ? `${detail.board.title} - medraw` : 'medraw - ZenoHosp';
    return () => {
      document.title = 'medraw - ZenoHosp';
    };
  }, [detail]);

  const access = detail?.access ?? 'viewer';
  const canEdit = (access === 'editor' || access === 'owner') && !sync.readOnly;
  const userId = user?.id ?? '';
  const modelCameras = sync.modelCameras;

  const updateModel = useCallback((elementId: string, change: (data: Model3DData) => Model3DData) => {
    if (!excalidraw) return;
    let changed = false;
    const next = excalidraw.getSceneElementsIncludingDeleted().map((el) => {
      if (el.id !== elementId || el.isDeleted) return el;
      const current = parseModelData(el.customData);
      if (!current) return el;
      const updated = change(current);
      if (updated === current) return el;
      changed = true;
      return newElementWith(el, { customData: toCustomData(updated) });
    });
    if (!changed) return;
    // Excalidraw tracks the active embed by object identity; point it at the replaced element so it stays interactive.
    const active = excalidraw.getAppState().activeEmbeddable;
    const replaced = active?.element.id === elementId ? next.find((el) => el.id === elementId) : undefined;
    excalidraw.updateScene({
      elements: next,
      appState: replaced ? ({ activeEmbeddable: { element: replaced, state: active!.state } } as never) : undefined,
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  }, [excalidraw]);

  const [modelSelected, setModelSelected] = useState(false);
  useEffect(() => {
    if (!excalidraw) return;
    let lastIds: unknown = null;
    return excalidraw.onChange((elements, appState) => {
      // Excalidraw replaces this object only when the selection changes, so unrelated edits cost nothing here.
      const ids = appState.selectedElementIds;
      if (ids === lastIds) return;
      lastIds = ids;
      const selected = Object.keys(ids).length > 0 &&
        elements.some((el) => ids[el.id] && el.type === 'embeddable' && !el.isDeleted && isModelLink(el.link));
      setModelSelected((prev) => (prev === selected ? prev : selected));
    });
  }, [excalidraw]);

  const insertModel = useCallback((model: CatalogModel) => {
    setPickingModel(false);
    if (!excalidraw) return;
    const view = excalidraw.getAppState();
    const centerX = -view.scrollX + view.width / 2 / view.zoom.value;
    const centerY = -view.scrollY + view.height / 2 / view.zoom.value;
    const id = randomId().replace(/-/g, '').slice(0, 21);
    const [element] = restoreElements([{
      type: 'embeddable',
      id,
      x: Math.round(centerX - MODEL_SIZE / 2),
      y: Math.round(centerY - MODEL_SIZE / 2),
      width: MODEL_SIZE,
      height: MODEL_SIZE,
      strokeColor: '#0B6E78',
      backgroundColor: '#f8fafc',
      fillStyle: 'solid',
      strokeWidth: 1,
      roughness: 0,
      roundness: { type: 3 },
      link: modelLink(model.modelId),
      customData: toCustomData(newModelData(model.modelId, model.title, model.credit)),
    } as never], null);
    excalidraw.updateScene({
      elements: [...excalidraw.getSceneElementsIncludingDeleted(), element],
      appState: { selectedElementIds: { [id]: true } } as never,
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  }, [excalidraw]);

  const modelServices = useMemo<Model3DServices>(
    () => ({ cameras: modelCameras, userId, canEdit, updateModel }),
    [modelCameras, userId, canEdit, updateModel],
  );

  // Early return stays below every hook so the hook order never changes between renders.
  if (error) {
    return (
      <div className="md-page">
        <header className="md-topbar"><Logo /></header>
        <main className="md-main">
          <div className="hms-card hms-empty-state">
            <p>{error}</p>
            <Link to="/" className="hms-btn-primary">Back to boards</Link>
          </div>
        </main>
      </div>
    );
  }


  return (
    <div className="md-board-page">
      <header className="md-topbar">
        <Link to="/" className="hms-btn-icon" aria-label="Back to boards"><ArrowLeft size={16} /></Link>
        <Logo />
        <div className="md-topbar__middle">
          {detail && <BoardTitle detail={detail} canEdit={canEdit} onRenamed={(t) => setDetail({ ...detail, board: { ...detail.board, title: t } })} />}
          {detail?.board.caseRef && (
            <span className="hms-badge is-soft is-teal" title={detail.board.caseTitle ?? undefined}>
              <BedDouble size={13} aria-hidden="true" />
              {detail.patientName ?? detail.board.caseRef}
              {detail.ward ? ` · ${detail.ward}, bed ${detail.bed}` : ''}
            </span>
          )}
        </div>
        {canEdit && sync.ready && (
          <button type="button" className="hms-btn-secondary is-sm md-topbar__action" onClick={() => setPickingModel(true)} data-testid="add-model">
            <Box size={14} aria-hidden="true" /> <span className="md-topbar__action-label">3D model</span>
          </button>
        )}
        {canEdit && sync.ready && (
          <button
            type="button"
            className={`hms-btn-secondary is-sm md-topbar__action${presenting ? ' is-presenting' : ''}`}
            aria-pressed={presenting}
            onClick={() => {
              setPresenting((p) => !p);
              setFollowing(null);
            }}
            data-testid="present"
            title={presenting ? 'Stop presenting' : 'Everyone on this board follows your view'}
          >
            <Presentation size={14} aria-hidden="true" /> <span className="md-topbar__action-label">{presenting ? 'Presenting' : 'Present'}</span>
          </button>
        )}
        <Avatars
          people={sync.people}
          followingId={followedId}
          onFollow={(id) => {
            setFollowing((f) => (f === id || followedId === id ? null : id));
            setPresenting(false);
          }}
        />
        <StatusPill pill={sync.pill} />
        <NameButton />
      </header>

      {followed && (
        <div className="hms-alert is-blue md-banner" role="status" data-testid="following-banner">
          Following {followed.name}{followed.presenting ? ' (presenting)' : ''}. Move the canvas to look around on your own.
          <button type="button" className="hms-btn-secondary is-sm" onClick={() => setFollowing(null)}>Stop following</button>
        </div>
      )}
      {!followed && presenter && !presenting && (
        <div className="hms-alert is-blue md-banner" role="status" data-testid="presenter-banner">
          {presenter.name} is presenting.
          <button type="button" className="hms-btn-primary is-sm" onClick={() => setFollowing('presenter')}>Follow {presenter.name}</button>
        </div>
      )}
      {sync.notice === 'outdated-client' && (
        <div className="hms-alert is-amber md-banner" role="alert">
          A newer version of medraw is available. This board is view-only until you refresh.
          <button type="button" className="hms-btn-secondary is-sm" onClick={() => window.location.reload()}>Refresh</button>
        </div>
      )}
      {sync.notice === 'full' && (
        <div className="hms-alert is-red md-banner" role="alert" data-testid="full-banner">
          This board has reached its size limit and is now view-only. Start a new board to keep working.
        </div>
      )}
      {sync.notice === 'deleted' && (
        <div className="hms-alert is-red md-banner" role="alert" data-testid="deleted-banner">
          This board was deleted by its owner. You can still see your copy, but changes are no longer saved.
          <Link to="/" className="hms-btn-secondary is-sm">Back to boards</Link>
        </div>
      )}
      {sync.notice === 'forbidden' && (
        <div className="hms-alert is-red md-banner" role="alert">
          You no longer have access to this board. Your view is not being updated.
        </div>
      )}
      {sync.pill.kind === 'offline' && sync.pill.unsent > 0 && (
        <div className="hms-alert is-amber md-banner" role="status" data-testid="offline-banner">
          Offline · {sync.pill.unsent} unsent {sync.pill.unsent === 1 ? 'change' : 'changes'}. Keep drawing; everything syncs when the connection returns.
        </div>
      )}

      {sync.images.failed.length > 0 && (
        <div className="hms-alert is-red md-banner" role="alert" data-testid="image-failed">
          {sync.images.failed.length === 1 ? 'An image' : `${sync.images.failed.length} images`} could not be uploaded: {sync.images.failed[0].message}. Others cannot see {sync.images.failed.length === 1 ? 'it' : 'them'}.
          <button type="button" className="hms-btn-secondary is-sm" onClick={sync.retryImages}>Try again</button>
        </div>
      )}
      {sync.images.waiting > 0 && (
        <div className="hms-alert is-amber md-banner" role="status" data-testid="image-waiting">
          {sync.images.waiting === 1 ? '1 image is' : `${sync.images.waiting} images are`} waiting to upload. {sync.images.waiting === 1 ? 'It stays' : 'They stay'} on this device and will be sent when the connection returns.
          <button type="button" className="hms-btn-secondary is-sm" onClick={sync.retryImages}>Retry now</button>
        </div>
      )}
      {sync.images.uploaded > 0 && !privacyNoteSeen && (
        <div className="hms-alert is-blue md-banner" role="status" data-testid="image-privacy">
          Image added. Hidden file data (EXIF) was removed. If a patient name or ID is visible in the picture itself, cover it before sharing.
          <button type="button" className="hms-btn-secondary is-sm" onClick={() => setPrivacyNoteSeen(true)}>OK</button>
        </div>
      )}
      {sync.alsoTyping.length > 0 && (
        <div className="hms-alert is-blue md-banner" role="status" data-testid="typing-banner">
          {sync.alsoTyping.join(', ')} {sync.alsoTyping.length === 1 ? 'is' : 'are'} typing in this text box too. The last edit will be kept.
        </div>
      )}

      <div className={`md-canvas${modelSelected ? ' has-model-selected' : ''}`} data-testid="canvas" data-ready={sync.ready}>
        {detail ? (
          <ErrorBoundary fallback={
            <div className="hms-card hms-empty-state md-canvas-error" role="alert">
              <p>This board could not be displayed. Your changes are safe; reloading usually fixes it.</p>
              <button type="button" className="hms-btn-primary" onClick={() => window.location.reload()}>Reload</button>
            </div>
          }>
          <Model3DContext.Provider value={modelServices}>
          <Excalidraw
            key={boardId}
            excalidrawAPI={setExcalidraw}
            initialData={INITIAL_DATA}
            UIOptions={UI_OPTIONS}
            viewModeEnabled={!canEdit}
            isCollaborating
            onPointerUpdate={sync.onPointerUpdate}
            onScrollChange={onScrollChange}
            generateIdForFile={sync.registerImageFile}
            validateEmbeddable={isModelLink}
            renderEmbeddable={renderModel}
            onLinkOpen={ignoreModelLinks}
            name={detail.board.title}
            autoFocus
          >
            <MainMenu>
              <MainMenu.DefaultItems.SaveAsImage />
              <MainMenu.DefaultItems.ChangeCanvasBackground />
              <MainMenu.DefaultItems.Help />
            </MainMenu>
          </Excalidraw>
          </Model3DContext.Provider>
          </ErrorBoundary>
        ) : (
          <div className="hms-loading">Opening board…</div>
        )}
      </div>
      {pickingModel && <ModelPickerModal onInsert={insertModel} onClose={closePicker} />}
    </div>
  );
}

export default BoardPage;
