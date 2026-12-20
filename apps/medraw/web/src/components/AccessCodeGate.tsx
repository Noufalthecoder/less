import { useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { AccessCodeNeeded } from '../auth/session';

/** Shown instead of the app when the hospital has set a shared access code and this browser has not given it. */
export function AccessCodeGate({ children }: { children: ReactNode }) {
  const { accessCode, submitAccessCode } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!accessCode) return <>{children}</>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await submitAccessCode(code);
      setCode('');
    } catch (err) {
      setError(err instanceof AccessCodeNeeded ? 'That access code is not right. Please check it and try again.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="md-page" data-testid="access-gate">
      <header className="md-topbar">
        <span className="md-logo">
          <span className="md-logo__text">medraw</span>
        </span>
      </header>
      <main className="md-main md-main--narrow">
        <div className="hms-page-header">
          <div>
            <h1 className="hms-page-title">Access code</h1>
            <p className="hms-page-subtitle">This site is private. Enter the access code you were given to continue.</p>
          </div>
        </div>
        {error ? (
          <div className="hms-alert is-red" role="alert">{error}</div>
        ) : accessCode === 'wrong' ? (
          <div className="hms-alert is-red" role="alert">The access code saved in this browser is no longer accepted.</div>
        ) : null}
        <form className="hms-card" onSubmit={submit}>
          <div className="hms-form-group">
            <label className="hms-label" htmlFor="md-access-code">Access code</label>
            <input id="md-access-code" className="hms-input" type="password" autoComplete="off" maxLength={128}
              value={code} autoFocus data-testid="access-code" onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="md-form-actions">
            <button type="submit" className="hms-btn-primary" disabled={busy || !code.trim()}>Continue</button>
          </div>
        </form>
      </main>
    </div>
  );
}
