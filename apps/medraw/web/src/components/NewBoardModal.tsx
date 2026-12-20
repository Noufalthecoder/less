import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { CaseItem } from '../api/types';
import { Modal } from './Modal';

export function NewBoardModal({ forCase, onClose }: { forCase: CaseItem | null; onClose: () => void }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(forCase ? `${forCase.title} discussion` : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const board = await api.createBoard(title.trim(), forCase?.caseRef ?? null);
      navigate(`/b/${board.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={forCase ? 'New case board' : 'New board'} onClose={onClose}>
      <form className="hms-form-group" onSubmit={submit}>
        {forCase && (
          <p className="md-modal-context">
            {forCase.patientName ?? forCase.patientRef} · {forCase.ward}, bed {forCase.bed}
          </p>
        )}
        <label className="hms-label" htmlFor="md-board-title">Board title</label>
        <input id="md-board-title" className="hms-input" value={title} maxLength={200} autoFocus
          onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Anatomy teaching - knee" />
        {error && <span className="hms-form-error">{error}</span>}
        <div className="md-form-actions">
          <button type="button" className="hms-btn-cancel" onClick={onClose}>Cancel</button>
          <button type="submit" className="hms-btn-primary" disabled={busy || !title.trim()}>
            {busy ? 'Creating…' : 'Create board'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
