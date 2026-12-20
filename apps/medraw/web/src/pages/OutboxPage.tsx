import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { OutboxItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AppHeader } from '../components/AppHeader';

/** /dev/outbox: messages the mocked Notifier would have sent (email, SMS, WhatsApp). */
export function OutboxPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<OutboxItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const ctl = new AbortController();
    api.outbox(ctl.signal).then(setItems).catch((e: Error) => e.name !== 'AbortError' && setError(e.message));
    return () => ctl.abort();
  }, [user]);

  return (
    <div className="md-page">
      <AppHeader />
      <main className="md-main">
        <div className="hms-page-header">
          <div>
            <h1 className="hms-page-title">Notification outbox</h1>
            <p className="hms-page-subtitle">Local mock. Nothing here is actually sent.</p>
          </div>
        </div>
        {error && <div className="hms-alert is-red" role="alert">{error}</div>}
        {items === null ? (
          <div className="hms-loading">Loading…</div>
        ) : items.length === 0 ? (
          <div className="hms-card hms-empty-state">No messages yet.</div>
        ) : (
          <div className="hms-table-wrapper">
            <table className="hms-table">
              <thead>
                <tr><th>When</th><th>Channel</th><th>To</th><th>Subject</th><th>Message</th></tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id}>
                    <td>{new Date(m.createdAt).toLocaleString()}</td>
                    <td><span className="hms-badge is-soft is-neutral">{m.channel}</span></td>
                    <td>{m.recipient}</td>
                    <td className="md-strong">{m.subject}</td>
                    <td>{m.body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
