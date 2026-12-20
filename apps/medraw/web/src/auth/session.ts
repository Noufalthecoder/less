import { ApiError, requestJson } from '../api/http';
import type { GuestResponse, MfaChallenge, TokenResponse, User } from '../api/types';

const KEY_GUEST = 'medraw.guestKey';
const KEY_REFRESH = 'medraw.refreshToken';
const KEY_MODE = 'medraw.mode';
const KEY_ACCESS = 'medraw.accessCode';
const REFRESH_LOCK = 'medraw.refresh';
const EARLY_REFRESH_MS = 60_000;

type Mode = 'guest' | 'dev';
type Listener = (user: User | null) => void;

export type AccessCodeState = 'required' | 'wrong';

/** The site is protected by a shared access code that this browser has not given yet, or gave wrongly. */
export class AccessCodeNeeded extends Error {
  constructor(readonly state: AccessCodeState, message: string) {
    super(message);
  }
}

/**
 * Holds the signed-in identity. Like Excalidraw there is no sign-up: a browser gets a guest
 * identity automatically. Concurrent callers share one in-flight refresh, and tabs serialise
 * refresh-token rotation through a Web Lock so they never invalidate each other's token.
 */
export class SessionManager {
  private accessToken: string | null = null;
  private accessExpiresAt = 0;
  private user: User | null = null;
  private inflight: Promise<string> | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly codeListeners = new Set<(state: AccessCodeState) => void>();

  constructor(private readonly storage: Storage = window.localStorage) {}

  get currentUser(): User | null {
    return this.user;
  }

  get mode(): Mode {
    return this.storage.getItem(KEY_MODE) === 'dev' ? 'dev' : 'guest';
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Called whenever the server asks for the access code, at start-up or hours later when a session is renewed. */
  onAccessCodeNeeded(fn: (state: AccessCodeState) => void): () => void {
    this.codeListeners.add(fn);
    return () => this.codeListeners.delete(fn);
  }

  /** Stores the code the person typed and signs in with it; throws again if the server still refuses. */
  async submitAccessCode(code: string): Promise<void> {
    this.storage.setItem(KEY_ACCESS, code.trim());
    this.invalidate();
    await this.getAccessToken();
  }

  /** Returns a valid access token, signing in as a guest if needed. Safe to call concurrently. */
  getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.accessExpiresAt - EARLY_REFRESH_MS) {
      return Promise.resolve(this.accessToken);
    }
    if (!this.inflight) {
      this.inflight = this.obtain().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  /** Forces a new access token on the next call (after a 401). */
  invalidate() {
    this.accessToken = null;
    this.accessExpiresAt = 0;
  }

  async renameGuest(displayName: string): Promise<void> {
    await this.withLock(() => this.guestLogin(displayName));
  }

  async startDevLogin(userId: string): Promise<MfaChallenge> {
    return requestJson<MfaChallenge>('/api/auth/dev/login', { method: 'POST', body: { userId } });
  }

  async completeDevLogin(challengeId: string, code: string): Promise<void> {
    const t = await requestJson<TokenResponse>('/api/auth/mfa', { method: 'POST', body: { challengeId, code } });
    this.storage.setItem(KEY_MODE, 'dev');
    this.apply(t);
  }

  /** Leaves a dev login and returns to this browser's guest identity. */
  async signOut(): Promise<void> {
    const refresh = this.storage.getItem(KEY_REFRESH);
    this.storage.removeItem(KEY_REFRESH);
    this.storage.setItem(KEY_MODE, 'guest');
    this.invalidate();
    this.user = null;
    if (refresh) {
      await requestJson('/api/auth/logout', { method: 'POST', body: { refreshToken: refresh } }).catch(() => undefined);
    }
    await this.getAccessToken();
  }

  private async obtain(): Promise<string> {
    return this.withLock(async () => {
      const refresh = this.storage.getItem(KEY_REFRESH);
      if (refresh) {
        try {
          const t = await requestJson<TokenResponse>('/api/auth/refresh', { method: 'POST', body: { refreshToken: refresh } });
          this.apply(t);
          return t.accessToken;
        } catch (e) {
          // Only a clear refusal ends the session; a 5xx or network error is retried later with the same token.
          if (!(e instanceof ApiError) || (e.status !== 401 && e.status !== 403)) throw e;
          this.storage.removeItem(KEY_REFRESH);
        }
      }
      if (this.mode === 'dev') this.storage.setItem(KEY_MODE, 'guest');
      return this.guestLogin(null);
    });
  }

  private async guestLogin(displayName: string | null): Promise<string> {
    let res: GuestResponse;
    try {
      res = await requestJson<GuestResponse>('/api/auth/guest', {
        method: 'POST',
        body: { guestKey: this.storage.getItem(KEY_GUEST), displayName, accessCode: this.storage.getItem(KEY_ACCESS) },
      });
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'access_code_required' || e.code === 'access_code_wrong')) {
        // A refused code is forgotten at once: sending it again would only count towards the lock-out.
        this.storage.removeItem(KEY_ACCESS);
        const state: AccessCodeState = e.code === 'access_code_wrong' ? 'wrong' : 'required';
        this.codeListeners.forEach((fn) => fn(state));
        throw new AccessCodeNeeded(state, e.message);
      }
      throw e;
    }
    this.storage.setItem(KEY_GUEST, res.guestKey);
    this.storage.setItem(KEY_MODE, 'guest');
    this.apply(res.session);
    return res.session.accessToken;
  }

  private apply(t: TokenResponse) {
    this.accessToken = t.accessToken;
    this.accessExpiresAt = Date.parse(t.accessExpiresAt);
    this.storage.setItem(KEY_REFRESH, t.refreshToken);
    this.user = t.user;
    this.listeners.forEach((fn) => fn(t.user));
  }

  private withLock<T>(fn: () => Promise<T>): Promise<T> {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    return locks ? (locks.request(REFRESH_LOCK, fn) as Promise<T>) : fn();
  }
}

export const session = new SessionManager();
