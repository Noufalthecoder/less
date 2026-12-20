import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';

/**
 * /new: creates an untitled board straight away and opens it (start drawing in one click).
 *
 * /new?title=<name> opens the general board with that exact title, creating it only when none
 * exists, so everyone who follows the same link (e.g. from a LESS. brochure) lands on one board.
 * &present=1 or &follow=1 carry through to the board (present your view, or follow the presenter).
 */
export function NewBoardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || started.current) return;
    started.current = true;
    const title = params.get('title')?.trim().slice(0, 200) || '';
    const mode = params.get('present') === '1' ? '?present=1' : params.get('follow') === '1' ? '?follow=1' : '';
    const open = (id: string) => navigate(`/b/${id}${mode}`, { replace: true });
    (async () => {
      if (title) {
        const existing = (await api.boards('teaching')).find((b) => b.title === title);
        if (existing) return open(existing.id);
      }
      const b = await api.createBoard(title || 'Untitled board', null);
      open(b.id);
    })().catch((e: Error) => setError(e.message));
  }, [user, navigate, params]);

  return (
    <div className="md-center">
      {error ? (
        <div className="hms-card hms-empty-state">
          <p>{error}</p>
          <Link to="/" className="hms-btn-primary">Back to boards</Link>
        </div>
      ) : (
        <div className="hms-loading">Opening the board…</div>
      )}
    </div>
  );
}
