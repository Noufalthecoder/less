import type { Person } from '../board/presence';

function initials(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function Avatars({ people, max = 5 }: { people: Person[]; max?: number }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="md-avatars" aria-label={`${people.length} people on this board`} data-testid="avatars">
      {shown.map((p) => (
        <span key={p.id} className={`md-avatar is-c${p.colorIndex}`} title={p.isMe ? `${p.name} (you)` : p.name}>
          {initials(p.name)}
        </span>
      ))}
      {extra > 0 && <span className="md-avatar is-more">+{extra}</span>}
    </div>
  );
}
