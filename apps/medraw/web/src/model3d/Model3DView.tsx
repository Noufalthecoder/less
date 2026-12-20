import { Box, Eye, EyeOff, Info, Layers, MapPin, RotateCcw, ScanEye, X } from 'lucide-react';
import { useContext, useEffect, useMemo, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import { randomId } from '../util/ids';
import { loadModelBytes } from './catalog';
import { DEFAULT_CAMERA, parseModelData, sameCamera, withCamera, withHidden, withoutPin, withPin, type Vec3 } from './data';
import { Model3DContext } from './Model3DContext';
import { ModelStage, type ModelInfo } from './ModelStage';

type Phase = 'loading' | 'ready' | 'error' | 'unsupported';
type Panel = 'structures' | 'pins' | 'info' | null;

/** Browsers allow only a handful of WebGL contexts; the least recently started views are paused first. */
const MAX_LIVE = 6;
const live: { id: string; pause: () => void; inUse: () => boolean }[] = [];
const stills = new Map<string, string>();
const MAX_STILLS = 24;

/** Keeps the newest stills only; each is an encoded image and would otherwise pile up for the page's lifetime. */
function rememberStill(id: string, image: string) {
  stills.delete(id);
  stills.set(id, image);
  while (stills.size > MAX_STILLS) stills.delete(stills.keys().next().value as string);
}
/**
 * Keeps the board from reacting to pointer input meant for the model. Pointer-up must pass (orbit controls
 * listen for it on the document) and so must keys, so undo and other board shortcuts keep working.
 */
const stop = (e: SyntheticEvent) => e.stopPropagation();

/** The model someone is working with is never the one paused; the oldest idle view goes first. */
function claimLive(id: string, pause: () => void, inUse: () => boolean) {
  releaseLive(id);
  live.push({ id, pause, inUse });
  while (live.length > MAX_LIVE) {
    const at = Math.max(0, live.findIndex((v) => v.id !== id && !v.inUse()));
    live.splice(at, 1)[0].pause();
  }
}

function releaseLive(id: string) {
  const at = live.findIndex((v) => v.id === id);
  if (at >= 0) live.splice(at, 1);
}

interface Props {
  elementId: string;
  customData: unknown;
  zoom: number;
  active: boolean;
}

/** A 3D model placed on the board. Excalidraw positions and scales this box; Three.js draws inside it. */
export function Model3DView({ elementId, customData, zoom, active }: Props) {
  const services = useContext(Model3DContext);
  const data = useMemo(() => parseModelData(customData), [customData]);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<ModelStage | null>(null);
  const servicesRef = useRef(services);
  const dataRef = useRef(data);
  const activeRef = useRef(active);
  servicesRef.current = services;
  dataRef.current = data;
  activeRef.current = active;

  const [phase, setPhase] = useState<Phase>(() => (ModelStage.isSupported() ? 'loading' : 'unsupported'));
  const [onScreen, setOnScreen] = useState(true);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState<string | null>(() => stills.get(elementId) ?? null);
  const [info, setInfo] = useState<ModelInfo>({ parts: [], triangles: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [xray, setXray] = useState(false);
  const [draft, setDraft] = useState<Vec3 | null>(null);
  const [label, setLabel] = useState('');
  const [panel, setPanel] = useState<Panel>(null);
  const [filter, setFilter] = useState('');
  const modelId = data?.modelId ?? null;
  const wantLive = onScreen && !paused && phase !== 'unsupported' && modelId !== null;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1].isIntersecting));
    io.observe(host);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (active) setPaused(false);
    else {
      setPinMode(false);
      setDraft(null);
      setPanel(null);
      setHovered(null);
    }
  }, [active]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !wantLive || !modelId) return;
    let cancelled = false;
    setPhase('loading');
    const stage = new ModelStage(host, {
      onCameraLive: (camera) => {
        const s = servicesRef.current;
        if (s.canEdit) s.cameras?.publish(elementId, camera);
      },
      onCameraCommit: (camera) => {
        const s = servicesRef.current;
        s.cameras?.clear();
        // A click without movement ends a gesture too; an unchanged view is not worth a write.
        if (s.canEdit) s.updateModel(elementId, (d) => (sameCamera(d.camera, camera) ? d : withCamera(d, camera)));
      },
      onPick: (point) => {
        setDraft(point);
        setLabel('');
      },
      onHover: setHovered,
      onContextLost: () => setPaused(true),
    });
    stageRef.current = stage;
    claimLive(elementId, () => setPaused(true), () => activeRef.current);
    const resizer = new ResizeObserver(() => stage.resize());
    resizer.observe(host);
    loadModelBytes(modelId)
      .then((bytes) => stage.load(bytes))
      .then((loaded) => {
        if (cancelled) return;
        const current = dataRef.current;
        if (current) {
          stage.setCamera(current.camera);
          stage.setPins(current.pins);
          stage.setHidden(current.hidden);
        }
        setInfo(loaded);
        setPhase('ready');
        if (import.meta.env.DEV) {
          const hook = window as unknown as { __medrawModels?: Record<string, ModelStage> };
          (hook.__medrawModels ??= {})[elementId] = stage;
        }
      })
      .catch(() => !cancelled && setPhase('error'));
    return () => {
      cancelled = true;
      const shot = stage.snapshot();
      if (shot) {
        rememberStill(elementId, shot);
        setStill(shot);
      }
      servicesRef.current.cameras?.clear();
      resizer.disconnect();
      releaseLive(elementId);
      if (import.meta.env.DEV) {
        delete (window as unknown as { __medrawModels?: Record<string, ModelStage> }).__medrawModels?.[elementId];
      }
      stage.dispose();
      if (stageRef.current === stage) stageRef.current = null;
    };
  }, [elementId, modelId, wantLive]);

  // Compared by value: any remote change to the element (someone dragging it, say) produces new objects with
  // the same content, and rebuilding pin geometry and label textures for that would be wasted GPU work.
  const cameraKey = useMemo(() => JSON.stringify(data?.camera ?? null), [data]);
  const pinsKey = useMemo(() => JSON.stringify(data?.pins ?? null), [data]);
  const hiddenKey = useMemo(() => JSON.stringify(data?.hidden ?? null), [data]);
  useEffect(() => {
    const current = dataRef.current;
    if (phase === 'ready' && current) stageRef.current?.setCamera(current.camera);
  }, [cameraKey, phase]);
  useEffect(() => {
    const current = dataRef.current;
    if (phase === 'ready' && current) stageRef.current?.setPins(current.pins);
  }, [pinsKey, phase]);
  useEffect(() => {
    const current = dataRef.current;
    if (phase === 'ready' && current) stageRef.current?.setHidden(current.hidden);
  }, [hiddenKey, phase]);
  useEffect(() => {
    stageRef.current?.setPinMode(pinMode);
  }, [pinMode, phase]);
  useEffect(() => {
    stageRef.current?.setXray(xray);
  }, [xray, phase]);
  // Debounced: a pinch-zoom changes the zoom many times a second, and each change reallocates GPU buffers.
  useEffect(() => {
    const apply = () => stageRef.current?.setPixelRatio(Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * zoom)));
    if (phase !== 'ready') return;
    const timer = window.setTimeout(apply, 160);
    return () => window.clearTimeout(timer);
  }, [zoom, phase]);

  const cameras = services.cameras;
  useEffect(() => {
    if (!cameras) return;
    return cameras.subscribe(elementId, (remote) => stageRef.current?.setCamera(remote));
  }, [cameras, elementId]);

  if (!data) {
    return <div className="md-model3d is-message">This 3D model could not be read.</div>;
  }

  const hiddenSet = new Set(data.hidden);
  const setHiddenNames = (names: string[]) => services.updateModel(elementId, (d) => withHidden(d, names));
  const togglePart = (name: string) =>
    setHiddenNames(hiddenSet.has(name) ? data.hidden.filter((n) => n !== name) : [...data.hidden, name]);
  const q = filter.trim().toLowerCase();
  const shownParts = q ? info.parts.filter((p) => p.toLowerCase().includes(q)) : info.parts;
  const openPanel = (next: Exclude<Panel, null>) => setPanel(panel === next ? null : next);

  const addPin = (e: FormEvent) => {
    e.preventDefault();
    const text = label.trim();
    if (!draft || !text) return;
    const pin = { id: randomId(), point: draft, label: text, authorId: services.userId };
    services.updateModel(elementId, (d) => withPin(d, pin));
    setDraft(null);
    setLabel('');
  };

  return (
    <div className={`md-model3d${active ? ' is-active' : ''}`} data-testid="model3d" data-phase={phase} data-model={data.modelId}
      data-parts={info.parts.length} onPointerDown={stop} onWheel={stop} onDoubleClick={stop} onContextMenu={stop}>
      <div ref={hostRef} className="md-model3d__stage" />
      {(phase !== 'ready' || !wantLive) && still && <img className="md-model3d__still" src={still} alt={`${data.title} (still view)`} />}
      {phase === 'loading' && wantLive && !still && <div className="md-model3d__note">Loading 3D model…</div>}
      {phase === 'error' && <div className="md-model3d__note is-error">This 3D model could not be loaded.</div>}
      {paused && phase !== 'unsupported' && (
        <button type="button" className="md-model3d__note is-button" onClick={() => setPaused(false)} data-testid="model3d-resume">
          3D view paused. Click to resume
        </button>
      )}
      {phase === 'unsupported' && (
        <div className="md-model3d__fallback">
          <Box size={28} aria-hidden="true" />
          <strong>{data.title}</strong>
          <span>3D view is not available on this device.</span>
          {data.pins.length > 0 && (
            <ol>{data.pins.map((p) => <li key={p.id}>{p.label}</li>)}</ol>
          )}
        </div>
      )}

      <span className="md-model3d__title"><Box size={12} aria-hidden="true" /> {data.title}</span>

      {active && phase === 'ready' && (
        <div className="md-model3d__tools">
          {services.canEdit && (
            <button type="button" className={`hms-btn-icon${pinMode ? ' is-active' : ''}`} aria-pressed={pinMode}
              title="Pin a label: click a spot on the model" aria-label="Pin a label" data-testid="model3d-pin"
              onClick={() => {
                setPinMode(!pinMode);
                setDraft(null);
              }}>
              <MapPin size={15} />
            </button>
          )}
          {info.parts.length > 1 && (
            <button type="button" className={`hms-btn-icon${panel === 'structures' ? ' is-active' : ''}`} aria-pressed={panel === 'structures'}
              title="Structures: show or hide parts" aria-label={`Structures (${info.parts.length})`} data-testid="model3d-structures"
              onClick={() => openPanel('structures')}>
              <Layers size={15} />
            </button>
          )}
          <button type="button" className={`hms-btn-icon${xray ? ' is-active' : ''}`} aria-pressed={xray}
            title="See-through view (only on your screen)" aria-label="See-through view" data-testid="model3d-xray" onClick={() => setXray(!xray)}>
            <ScanEye size={15} />
          </button>
          {services.canEdit && (
            <button type="button" className="hms-btn-icon" title="Reset view" aria-label="Reset view" data-testid="model3d-reset"
              onClick={() => services.updateModel(elementId, (d) => withCamera(d, DEFAULT_CAMERA))}>
              <RotateCcw size={15} />
            </button>
          )}
          <button type="button" className={`hms-btn-icon${panel === 'info' ? ' is-active' : ''}`} aria-pressed={panel === 'info'}
            title="About this model" aria-label="About this model" data-testid="model3d-info" onClick={() => openPanel('info')}>
            <Info size={15} />
          </button>
        </div>
      )}

      {active && hovered && !draft && <div className="md-model3d__hover" data-testid="model3d-hover">{hovered}</div>}
      {active && pinMode && !draft && !hovered && <div className="md-model3d__hint">Click a spot on the model to pin a label</div>}

      {active && draft && (
        <form className="md-model3d__draft" onSubmit={addPin}>
          <input className="hms-input" value={label} maxLength={80} autoFocus placeholder="Label, e.g. Left ventricle"
            aria-label="Pin label" data-testid="model3d-label" onChange={(e) => setLabel(e.target.value)} />
          <button type="submit" className="hms-btn-primary is-sm" disabled={!label.trim()}>Add</button>
          <button type="button" className="hms-btn-cancel is-sm" onClick={() => setDraft(null)}>Cancel</button>
        </form>
      )}

      {active && panel === 'structures' && (
        <div className="md-model3d__panel" data-testid="model3d-panel">
          <div className="md-model3d__panel-head">
            <input className="hms-input" type="search" value={filter} placeholder={`Search ${info.parts.length} structures`}
              aria-label="Search structures" onChange={(e) => setFilter(e.target.value)} />
            <button type="button" className="md-row-toggle" aria-label="Close" onClick={() => setPanel(null)}><X size={13} /></button>
          </div>
          {services.canEdit && (
            <div className="md-model3d__panel-actions">
              <button type="button" className="md-link-btn" disabled={data.hidden.length === 0} data-testid="model3d-show-all"
                onClick={() => setHiddenNames([])}>Show all</button>
              <button type="button" className="md-link-btn" disabled={shownParts.length === 0 || shownParts.length === info.parts.length}
                onClick={() => setHiddenNames(info.parts.filter((p) => !shownParts.includes(p)))}>Show only matches</button>
            </div>
          )}
          <ul onPointerLeave={() => stageRef.current?.highlight(null)}>
            {shownParts.map((name) => (
              <li key={name} className={hiddenSet.has(name) ? 'is-hidden' : undefined}
                onPointerEnter={() => stageRef.current?.highlight(hiddenSet.has(name) ? null : name)}>
                <span>{name}</span>
                {services.canEdit && (
                  <button type="button" className="md-row-toggle" aria-pressed={!hiddenSet.has(name)}
                    aria-label={`${hiddenSet.has(name) ? 'Show' : 'Hide'} ${name}`} onClick={() => togglePart(name)}>
                    {hiddenSet.has(name) ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {active && panel === 'info' && (
        <div className="md-model3d__panel is-info" data-testid="model3d-about">
          <div className="md-model3d__panel-head">
            <strong>{data.title}</strong>
            <button type="button" className="md-row-toggle" aria-label="Close" onClick={() => setPanel(null)}><X size={13} /></button>
          </div>
          <p>{info.parts.length} structures · {info.triangles.toLocaleString()} triangles</p>
          {data.credit && <p className="md-model3d__credit">{data.credit}. Converted and coloured by ZenoHosp.</p>}
          {data.pins.length > 0 && (
            <ul>
              {data.pins.map((p) => (
                <li key={p.id}>
                  <span>{p.label}</span>
                  {services.canEdit && (
                    <button type="button" className="md-row-toggle" aria-label={`Remove ${p.label}`}
                      onClick={() => services.updateModel(elementId, (d) => withoutPin(d, p.id))}>
                      <X size={13} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
