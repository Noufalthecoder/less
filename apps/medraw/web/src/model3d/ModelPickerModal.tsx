import { Box, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { api } from '../api/client';
import { checkGlbFile, listModels, loadThumbnail, type CatalogModel } from './catalog';

const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function Thumbnail({ model }: { model: CatalogModel }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (model.thumbnailAssetId) loadThumbnail(model.thumbnailAssetId).then((u) => live && setUrl(u)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [model.thumbnailAssetId]);
  return url ? (
    <img className="md-model-tile__image" src={url} alt="" loading="lazy" />
  ) : (
    <span className="md-model-tile__image is-empty"><Box size={30} aria-hidden="true" /></span>
  );
}

interface Props {
  onInsert: (model: CatalogModel) => void;
  onClose: () => void;
}

/** Browse the medical 3D library, search it in English, Hindi or Tamil, or import your own .glb. */
export function ModelPickerModal({ onInsert, onClose }: Props) {
  const [models, setModels] = useState<CatalogModel[] | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  const insertRef = useRef(onInsert);
  const open = useRef(true);
  closeRef.current = onClose;
  insertRef.current = onInsert;

  // Loads once per opening; callbacks are read through refs so a re-render of the page never restarts it.
  useEffect(() => {
    const ctl = new AbortController();
    open.current = true;
    listModels(ctl.signal).then(setModels).catch((e: Error) => e.name !== 'AbortError' && setError(e.message));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      open.current = false;
      ctl.abort();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setError(null);
    setBusy(true);
    try {
      const problem = await checkGlbFile(file);
      if (problem) {
        setError(problem);
        return;
      }
      const saved = await api.uploadModel(file, file.name.replace(/\.glb$/i, ''));
      // The picker may have been closed while the file was uploading; then nothing is placed.
      if (!open.current) return;
      insertRef.current({ modelId: `asset:${saved.id}`, title: saved.title, source: 'uploaded', category: 'Imported', bytes: saved.byteSize,
        keywords: [], parts: null, credit: '', license: null, sourceUrl: null, thumbnailAssetId: null });
    } catch (err) {
      if (open.current) setError((err as Error).message);
    } finally {
      if (open.current) setBusy(false);
    }
  };

  const categories = useMemo(() => ['All', ...new Set((models ?? []).map((m) => m.category))], [models]);
  const q = query.trim().toLowerCase();
  const shown = (models ?? []).filter((m) =>
    (category === 'All' || m.category === category) &&
    (!q || m.title.toLowerCase().includes(q) || m.category.toLowerCase().includes(q) || m.keywords.some((k) => k.toLowerCase().includes(q))));
  const credits = [...new Set((models ?? []).map((m) => m.credit).filter(Boolean))];

  return (
    <div className="hms-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hms-modal md-model-picker" role="dialog" aria-modal="true" aria-label="Add a 3D model">
        <div className="hms-modal-header">
          <h2>3D model library</h2>
          <button type="button" className="hms-btn-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="md-model-picker__bar">
          <input className="hms-input" type="search" value={query} autoFocus placeholder="Search: heart, knee, दिल, இதயம்…"
            aria-label="Search models" onChange={(e) => setQuery(e.target.value)} />
          <input ref={fileRef} type="file" accept=".glb,model/gltf-binary" className="md-visually-hidden" tabIndex={-1}
            aria-label="Import a .glb file" data-testid="model-file" onChange={onFile} />
          <button type="button" className="hms-btn-secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload size={14} aria-hidden="true" /> {busy ? 'Importing…' : 'Import .glb'}
          </button>
        </div>
        {categories.length > 2 && (
          <div className="md-chip-row" role="tablist" aria-label="Categories">
            {categories.map((c) => (
              <button key={c} type="button" role="tab" aria-selected={category === c}
                className={`md-chip${category === c ? ' is-active' : ''}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="md-model-picker__body">
          {error && <div className="hms-alert is-red" role="alert">{error}</div>}
          {models === null ? (
            <div className="hms-loading">Loading models…</div>
          ) : shown.length === 0 ? (
            <div className="hms-empty-state">No models match. Import a .glb file to add your own.</div>
          ) : (
            <ul className="md-model-grid">
              {shown.map((m) => (
                <li key={m.modelId}>
                  <button type="button" className="md-model-tile" onClick={() => onInsert(m)} data-testid={`model-${m.modelId}`}
                    data-title={m.title} title={m.credit || m.title}>
                    <Thumbnail model={m} />
                    <span className="md-model-tile__title">{m.title}</span>
                    <span className="md-model-tile__meta">
                      {m.parts ? `${m.parts} structures · ` : ''}{size(m.bytes)}
                      {m.source === 'uploaded' && ' · imported'}
                      {m.source === 'sample' && ' · simple shape'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="md-model-picker__credits">
          {credits.length > 0
            ? credits.map((c) => <span key={c}>{c}. Converted and coloured by ZenoHosp.</span>)
            : <span>Files stay on the hospital's own storage. Compressed .glb files (Draco, Meshopt, KTX2) are supported.</span>}
        </div>
      </div>
    </div>
  );
}
