import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';

/** /new: creates an untitled board straight away and opens it (start drawing in one click). */
export function NewBoardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || started.current) return;
    started.current = true;
    api.createBoard('Untitled board', null)
      .then((b) => navigate(`/b/${b.id}`, { replace: true }))
      .catch((e: Error) => setError(e.message));
  }, [user, navigate]);

  return (
    <div className="md-center">
      {error ? (
        <div className="hms-card hms-empty-state">
          <p>{error}</p>
          <Link to="/" className="hms-btn-primary">Back to boards</Link>
        </div>
      ) : (
        <div className="hms-loading">Creating your board…</div>
      )}
    </div>
  );
}
