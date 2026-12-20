import { AlertTriangle, Check, Eye, Loader2, WifiOff } from 'lucide-react';
import type { SyncPill } from '../board/syncStatus';

const LABEL: Record<SyncPill['kind'], (n: number) => string> = {
  connecting: () => 'Connecting…',
  saved: () => 'All changes saved',
  saving: () => 'Saving…',
  offline: (n) => (n > 0 ? `Offline · ${n} unsent` : 'Offline'),
  'not-saved': () => 'Not saved yet',
  'read-only': () => 'View only',
};

export function StatusPill({ pill }: { pill: SyncPill }) {
  const Icon =
    pill.kind === 'saved' ? Check
    : pill.kind === 'offline' ? WifiOff
    : pill.kind === 'not-saved' ? AlertTriangle
    : pill.kind === 'read-only' ? Eye
    : Loader2;
  const spinning = pill.kind === 'saving' || pill.kind === 'connecting';
  return (
    <span className={`md-pill is-${pill.kind}`} role="status" aria-live="polite" data-testid="status-pill"
      title={LABEL[pill.kind](pill.unsent)}>
      <Icon size={14} className={spinning ? 'md-spin' : undefined} aria-hidden="true" />
      <span className="md-pill__label">{LABEL[pill.kind](pill.unsent)}</span>
    </span>
  );
}
