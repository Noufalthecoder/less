import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '../api/types';
import { AccessCodeNeeded, session, type AccessCodeState } from './session';

interface AuthState {
  user: User | null;
  error: string | null;
  retry: () => void;
  /** Set while the server is asking for the shared access code; the app shows the code form instead of its pages. */
  accessCode: AccessCodeState | null;
  submitAccessCode: (code: string) => Promise<void>;
}

const AuthCtx = createContext<AuthState>({
  user: null,
  error: null,
  retry: () => undefined,
  accessCode: null,
  submitAccessCode: async () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(session.currentUser);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [accessCode, setAccessCode] = useState<AccessCodeState | null>(null);

  // A token refresh (every few minutes) hands over an equal user: keep the old object so nothing re-renders.
  useEffect(
    () =>
      session.subscribe((next) =>
        setUser((prev) =>
          prev && next && prev.id === next.id && prev.displayName === next.displayName && prev.role === next.role && prev.orgId === next.orgId
            ? prev
            : next)),
    [],
  );

  useEffect(() => {
    let live = true;
    setError(null);
    // A request for the access code is shown as its own form (see the listener below), not as an error.
    session.getAccessToken().catch((e: Error) => live && !(e instanceof AccessCodeNeeded) && setError(e.message));
    return () => {
      live = false;
    };
  }, [attempt]);

  useEffect(() => session.onAccessCodeNeeded(setAccessCode), []);

  const submitAccessCode = useCallback(async (code: string) => {
    await session.submitAccessCode(code);
    setError(null);
    setAccessCode(null);
  }, []);

  const value = useMemo(
    () => ({ user, error, retry: () => setAttempt((n) => n + 1), accessCode, submitAccessCode }),
    [user, error, accessCode, submitAccessCode],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
