import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { NameButton } from './NameButton';

export function Logo() {
  return (
    <Link to="/" className="md-logo" aria-label="medraw home">
      <span className="md-logo__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="18" height="18">
          <path d="M6 23c3-9 5-14 9-14s3 7 6 7 3-4 3-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </span>
      <span className="md-logo__text">medraw</span>
    </Link>
  );
}

export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="md-topbar">
      <Logo />
      <div className="md-topbar__middle">{children}</div>
      <NameButton />
    </header>
  );
}
