import { ChevronDown, ChevronRight, FileText, PenLine, Plus, Trash2 } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Board, CaseItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AppHeader } from '../components/AppHeader';
import { Modal } from '../components/Modal';
import { NewBoardModal } from '../components/NewBoardModal';

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function CaseBoards({ caseRef }: { caseRef: string }) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    api.caseBoards(caseRef, ctl.signal).then(setBoards).catch(() => undefined);
    return () => ctl.abort();
  }, [caseRef]);
  if (!boards) return <div className="md-case-boards">Loading boards…</div>;
  if (boards.length === 0) return <div className="md-case-boards">No boards yet for this case.</div>;
  return (
    <ul className="md-case-boards">
      {boards.map((b) => (
        <li key={b.id}>
          <Link to={`/b/${b.id}`} className="md-board-link">
            <FileText size={14} aria-hidden="true" /> {b.title}
          </Link>
          <span className="md-muted">edited {when(b.updatedAt)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Patient cases are hidden for now (demo): only general boards show. Set to true to bring them back. */
const SHOW_PATIENT_CASES = false;

export function HomePage() {
  const { user, error, retry } = useAuth();
  const [cases, setCases] = useState<CaseItem[] | null>(null);
  const [general, setGeneral] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ forCase: CaseItem | null } | null>(null);
  const [deleting, setDeleting] = useState<Board | null>(null);

  const confirmDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    try {
      await api.deleteBoard(target.id);
      setGeneral((list) => list?.filter((b) => b.id !== target.id) ?? null);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  };

  useEffect(() => {
    if (!user) return;
    const ctl = new AbortController();
    setLoadError(null);
    Promise.all([api.cases(ctl.signal), api.boards('teaching', ctl.signal)])
      .then(([c, g]) => {
        setCases(c);
        setGeneral(g);
      })
      .catch((e: Error) => e.name !== 'AbortError' && setLoadError(e.message));
    return () => ctl.abort();
  }, [user]);

  return (
    <div className="md-page">
      <AppHeader />
      <main className="md-main">
        {(error || loadError) && (
          <div className="hms-alert is-red" role="alert">
            {error ?? loadError}
            <button type="button" className="hms-btn-secondary is-sm" onClick={() => (error ? retry() : window.location.reload())}>
              Try again
            </button>
          </div>
        )}

        <section className="md-section">
          <div className="hms-page-header">
            <div>
              <h1 className="hms-page-title">Boards</h1>
              <p className="hms-page-subtitle">Teaching and general boards. Open one or start a new canvas.</p>
            </div>
            <div className="hms-page-actions">
              <button type="button" className="hms-btn-secondary" onClick={() => setCreating({ forCase: null })} data-testid="new-board">
                <Plus size={15} aria-hidden="true" /> Named board
              </button>
              <Link to="/new" className="hms-btn-primary" data-testid="start-drawing">
                <PenLine size={15} aria-hidden="true" /> Start drawing
              </Link>
            </div>
          </div>
          {general === null ? (
            <div className="hms-loading">Loading…</div>
          ) : general.length === 0 ? (
            <div className="hms-card hms-empty-state">No boards yet. Press “Start drawing” to open a blank canvas.</div>
          ) : (
            <div className="md-board-grid">
              {general.map((b) => (
                <div key={b.id} className="md-board-card-wrap">
                  <Link to={`/b/${b.id}`} className="md-board-card">
                    <span className="md-board-card__title">{b.title}</span>
                    <span className="md-muted">edited {when(b.updatedAt)}</span>
                  </Link>
                  {b.createdBy === user?.id && (
                    <button type="button" className="hms-btn-icon md-board-card__delete" aria-label={`Delete ${b.title}`}
                      onClick={() => setDeleting(b)}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {SHOW_PATIENT_CASES && (
        <section className="md-section">
          <div className="hms-page-header">
            <div>
              <h2 className="hms-page-title">Patient cases</h2>
              <p className="hms-page-subtitle">From the hospital system (sample data). A case can have several boards.</p>
            </div>
          </div>
          {cases === null ? (
            <div className="hms-loading">Loading cases…</div>
          ) : (
            <div className="hms-table-wrapper">
              <table className="hms-table">
                <thead>
                  <tr>
                    <th aria-label="Expand" />
                    <th>Case</th>
                    <th>Patient</th>
                    <th>Ward / bed</th>
                    <th>Department</th>
                    <th>Boards</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <Fragment key={c.caseRef}>
                      <tr>
                        <td>
                          <button type="button" className="md-row-toggle" aria-expanded={expanded === c.caseRef}
                            aria-label={`Show boards for ${c.title}`}
                            onClick={() => setExpanded(expanded === c.caseRef ? null : c.caseRef)}>
                            {expanded === c.caseRef ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </button>
                        </td>
                        <td className="md-strong">{c.title}</td>
                        <td>
                          {c.patientName ?? '—'} <span className="md-muted">{c.patientRef}</span>
                        </td>
                        <td>{c.ward} · {c.bed}</td>
                        <td>{c.department}</td>
                        <td><span className="hms-badge is-soft is-neutral">{c.boardCount}</span></td>
                        <td className="md-cell-actions">
                          <button type="button" className="hms-btn-secondary is-sm" onClick={() => setCreating({ forCase: c })}>
                            <Plus size={13} aria-hidden="true" /> New board
                          </button>
                        </td>
                      </tr>
                      {expanded === c.caseRef && (
                        <tr className="md-row-detail">
                          <td />
                          <td colSpan={6}><CaseBoards caseRef={c.caseRef} /></td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}
      </main>
      {creating && <NewBoardModal forCase={creating.forCase} onClose={() => setCreating(null)} />}
      {deleting && (
        <Modal title="Delete board?" onClose={() => setDeleting(null)}
          footer={
            <>
              <button type="button" className="hms-btn-cancel" onClick={() => setDeleting(null)}>Cancel</button>
              <button type="button" className="hms-btn-danger" onClick={confirmDelete}>Delete board</button>
            </>
          }>
          <p className="md-modal-context">“{deleting.title}” will be removed from the list for everyone. An admin can restore it later.</p>
        </Modal>
      )}
    </div>
  );
}
