import { Pencil } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { session } from '../auth/session';
import { Modal } from './Modal';

/** Shows who you are; guests can change their display name (no sign-up, like Excalidraw). */
export function NameButton() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;
  const isGuest = session.mode === 'guest';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      await session.renameGuest(trimmed);
      setOpen(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="md-user-chip"
        onClick={() => {
          if (!isGuest) return;
          setName(user.displayName);
          setOpen(true);
        }}
        title={isGuest ? 'Change your name' : user.role}
        data-testid="user-chip"
      >
        <span className="md-user-chip__name">{user.displayName}</span>
        {isGuest ? <Pencil size={12} aria-hidden="true" /> : <span className="hms-badge is-soft is-teal">{user.role}</span>}
      </button>
      {open && (
        <Modal title="Your name" onClose={() => setOpen(false)}>
          <form className="hms-form-group" onSubmit={submit}>
            <label className="hms-label" htmlFor="md-name">Name shown to others on a board</label>
            <input id="md-name" className="hms-input" value={name} maxLength={60} autoFocus
              onChange={(e) => setName(e.target.value)} placeholder="e.g. Dr. Ananya Rao" />
            {error && <span className="hms-form-error">{error}</span>}
            <div className="md-form-actions">
              <button type="button" className="hms-btn-cancel" onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className="hms-btn-primary" disabled={busy || !name.trim()}>Save</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
