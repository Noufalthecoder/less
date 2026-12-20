import type { Person } from '../board/presence';

function initials(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Who is on the board. Click someone else to follow their view; a ring marks whoever is presenting. */
export function Avatars({ people, max = 5, followingId, onFollow }: { people: Person[]; max?: number; followingId?: string | null; onFollow?: (id: string) => void }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="md-avatars" aria-label={`${people.length} people on this board`} data-testid="avatars">
      {shown.map((p) => {
        const cls = `md-avatar is-c${p.colorIndex}${p.presenting ? ' is-presenting' : ''}${followingId === p.id ? ' is-followed' : ''}`;
        const label = p.isMe ? `${p.name} (you)` : `${p.name}${p.presenting ? ', presenting' : ''}`;
        return p.isMe || !onFollow ? (
          <span key={p.id} className={cls} title={label}>
            {initials(p.name)}
          </span>
        ) : (
          <button key={p.id} type="button" className={cls} title={followingId === p.id ? `Stop following ${p.name}` : `Follow ${p.name}`}
            aria-label={followingId === p.id ? `Stop following ${p.name}` : `Follow ${label}`} aria-pressed={followingId === p.id}
            onClick={() => onFollow(p.id)}>
            {initials(p.name)}
          </button>
        );
      })}
      {extra > 0 && <span className="md-avatar is-more">+{extra}</span>}
    </div>
  );
}
