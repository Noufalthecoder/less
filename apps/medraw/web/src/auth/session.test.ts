import { beforeEach, describe, expect, it, vi } from 'vitest';

class MemoryStorage {
  private readonly data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

type Reply = { status: number; body?: unknown } | 'network-error';
const calls: { path: string; body: Record<string, unknown> }[] = [];
let replies: Reply[] = [];

const tokens = (n: number) => ({
  accessToken: `access-${n}`,
  accessExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  refreshToken: `refresh-${n}`,
  user: { id: 'u1', displayName: 'Guest 1234', role: 'staff', orgId: 'o1' },
});

async function newSession() {
  const storage = new MemoryStorage();
  vi.stubGlobal('window', { localStorage: storage });
  const { SessionManager, AccessCodeNeeded } = await import('./session');
  return { session: new SessionManager(storage as unknown as Storage), storage, AccessCodeNeeded };
}

beforeEach(() => {
  calls.length = 0;
  replies = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    calls.push({ path, body: JSON.parse(String(init.body ?? '{}')) });
    const reply = replies.shift();
    if (!reply || reply === 'network-error') throw new TypeError('network down');
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status });
  });
});

describe('session', () => {
  it('asks for the access code when the server requires one, then signs in with it', async () => {
    const { session, storage, AccessCodeNeeded } = await newSession();
    const asked: string[] = [];
    session.onAccessCodeNeeded((state) => asked.push(state));

    replies = [{ status: 403, body: { error: 'this site needs an access code', code: 'access_code_required' } }];
    await expect(session.getAccessToken()).rejects.toBeInstanceOf(AccessCodeNeeded);
    expect(asked).toEqual(['required']);
    expect(calls[0]!.body.accessCode).toBeNull();

    replies = [{ status: 200, body: { guestKey: 'k'.repeat(40), session: tokens(1) } }];
    await session.submitAccessCode('  ward-7-secret ');
    expect(calls[1]!.body.accessCode).toBe('ward-7-secret');
    expect(await session.getAccessToken()).toBe('access-1');
    expect(storage.getItem('medraw.accessCode')).toBe('ward-7-secret');
  });

  it('forgets a refused code instead of sending it again', async () => {
    const { session, storage, AccessCodeNeeded } = await newSession();
    const asked: string[] = [];
    session.onAccessCodeNeeded((state) => asked.push(state));
    replies = [{ status: 403, body: { error: 'that access code is not right', code: 'access_code_wrong' } }];
    await expect(session.submitAccessCode('old-code')).rejects.toBeInstanceOf(AccessCodeNeeded);
    expect(asked).toEqual(['wrong']);
    expect(storage.getItem('medraw.accessCode')).toBeNull();

    replies = [{ status: 403, body: { error: 'this site needs an access code', code: 'access_code_required' } }];
    await expect(session.getAccessToken()).rejects.toBeInstanceOf(AccessCodeNeeded);
    expect(calls[1]!.body.accessCode).toBeNull();
  });

  it('keeps the refresh token when a refresh reply is lost and sends the same token again', async () => {
    const { session, storage } = await newSession();
    storage.setItem('medraw.refreshToken', 'refresh-0');
    replies = ['network-error'];
    await expect(session.getAccessToken()).rejects.toThrow('Cannot reach the medraw server');
    expect(storage.getItem('medraw.refreshToken')).toBe('refresh-0');

    replies = [{ status: 200, body: tokens(2) }];
    expect(await session.getAccessToken()).toBe('access-2');
    expect(calls.map((c) => [c.path, c.body.refreshToken])).toEqual([
      ['/api/auth/refresh', 'refresh-0'],
      ['/api/auth/refresh', 'refresh-0'],
    ]);
    expect(storage.getItem('medraw.refreshToken')).toBe('refresh-2');
  });

  it('falls back to this browser\'s guest identity only when the server clearly refuses the refresh token', async () => {
    const { session, storage } = await newSession();
    storage.setItem('medraw.refreshToken', 'refresh-dead');
    storage.setItem('medraw.guestKey', 'g'.repeat(40));
    replies = [{ status: 401, body: { error: 'session expired' } }, { status: 200, body: { guestKey: 'g'.repeat(40), session: tokens(3) } }];
    expect(await session.getAccessToken()).toBe('access-3');
    expect(calls[1]).toEqual({ path: '/api/auth/guest', body: { guestKey: 'g'.repeat(40), displayName: null, accessCode: null } });
  });
});
