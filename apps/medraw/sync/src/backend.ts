export type BoardAccess = 'viewer' | 'commenter' | 'editor' | 'owner';

export interface AuthorizeResult {
  userId: string;
  orgId: string;
  displayName: string;
  access: BoardAccess;
  readOnly: boolean;
  clientSchemaVersion: number;
}

export interface BoardState {
  snapshot: string | null;
  uptoSeq: number;
  updates: { seq: number; update: string }[];
  lastSeq: number;
}

export interface AppendResult {
  seq: number;
  compactionDue: boolean;
}

export class BackendError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Talks to the Spring backend's /internal/sync API; the sync server has no database of its own. */
export class BackendClient {
  constructor(
    private readonly baseUrl: string,
    private readonly secret: string,
    private readonly timeoutMs: number,
  ) {}

  authorize(token: string, boardId: string): Promise<AuthorizeResult> {
    return this.call('POST', '/internal/sync/authorize', null, { token, boardId });
  }

  state(orgId: string, boardId: string): Promise<BoardState> {
    return this.call('GET', `/internal/sync/boards/${boardId}/state`, orgId);
  }

  /** Board data travels as raw bytes: no base64 inflation and no JSON string-length ceiling on the backend. */
  append(orgId: string, boardId: string, userId: string | null, update: Uint8Array): Promise<AppendResult> {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return this.call('POST', `/internal/sync/boards/${boardId}/updates${query}`, orgId, update);
  }

  saveVersion(orgId: string, boardId: string, uptoSeq: number, snapshot: Uint8Array): Promise<unknown> {
    return this.call('POST', `/internal/sync/boards/${boardId}/versions?uptoSeq=${uptoSeq}&kind=auto`, orgId, snapshot);
  }

  private async call<T>(method: string, path: string, orgId: string | null, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { 'X-Internal-Secret': this.secret };
    if (orgId) headers['X-Org-Id'] = orgId;
    const binary = body instanceof Uint8Array;
    if (body !== undefined) headers['Content-Type'] = binary ? 'application/octet-stream' : 'application/json';
    const res = await fetch(this.baseUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : binary ? (body as unknown as BodyInit) : JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) {
      throw new BackendError(res.status, `${method} ${path} -> ${res.status}`);
    }
    return (await res.json()) as T;
  }
}
