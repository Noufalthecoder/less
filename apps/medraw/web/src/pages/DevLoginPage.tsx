import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { LoginOption, MfaChallenge } from '../api/types';
import { session } from '../auth/session';
import { Logo } from '../components/AppHeader';

/** Local stand-in for ZenoHosp SSO: pick a seeded user, confirm the fake MFA code shown on screen. */
export function DevLoginPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<LoginOption[] | null>(null);
  const [picked, setPicked] = useState<LoginOption | null>(null);
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ctl = new AbortController();
    api.devUsers(ctl.signal).then(setUsers).catch((e: Error) => e.name !== 'AbortError' && setError(e.message));
    return () => ctl.abort();
  }, []);

  const pick = async (u: LoginOption) => {
    setError(null);
    setBusy(true);
    try {
      setChallenge(await session.startDevLogin(u.userId));
      setPicked(u);
      setCode('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (!challenge || busy) return;
    setBusy(true);
    setError(null);
    try {
      await session.completeDevLogin(challenge.challengeId, code);
      navigate('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const orgs = [...new Set((users ?? []).map((u) => u.orgName))];

  return (
    <div className="md-page">
      <header className="md-topbar"><Logo /></header>
      <main className="md-main md-main--narrow">
        <div className="hms-page-header">
          <div>
            <h1 className="hms-page-title">Developer sign-in</h1>
            <p className="hms-page-subtitle">Mock of ZenoHosp SSO for testing roles. All users are fake.</p>
          </div>
          <div className="hms-page-actions">
            <button type="button" className="hms-btn-secondary" onClick={() => session.signOut().then(() => navigate('/'))}>
              Continue as guest
            </button>
          </div>
        </div>
        {error && <div className="hms-alert is-red" role="alert">{error}</div>}

        {picked && challenge ? (
          <form className="hms-card" onSubmit={verify}>
            <p className="md-strong">Two-step check for {picked.displayName}</p>
            <p className="md-muted">Local mock: your 6-digit code is <strong data-testid="mfa-code">{challenge.devCode}</strong></p>
            <div className="hms-form-group">
              <label className="hms-label" htmlFor="md-mfa">Enter code</label>
              <input id="md-mfa" className="hms-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={code} autoFocus onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="md-form-actions">
              <button type="button" className="hms-btn-cancel" onClick={() => setPicked(null)}>Back</button>
              <button type="submit" className="hms-btn-primary" disabled={busy || code.length !== 6}>Verify</button>
            </div>
          </form>
        ) : users === null ? (
          <div className="hms-loading">Loading users…</div>
        ) : (
          orgs.map((org) => (
            <section key={org} className="md-section">
              <h2 className="md-section-title">{org}</h2>
              <div className="hms-table-wrapper">
                <table className="hms-table">
                  <tbody>
                    {users.filter((u) => u.orgName === org).map((u) => (
                      <tr key={u.userId}>
                        <td className="md-strong">{u.displayName}</td>
                        <td><span className="hms-badge is-soft is-teal">{u.role}</span></td>
                        <td className="md-cell-actions">
                          <button type="button" className="hms-btn-secondary is-sm" disabled={busy} onClick={() => pick(u)}>
                            Sign in
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))
        )}
      </main>
    </div>
  );
}
