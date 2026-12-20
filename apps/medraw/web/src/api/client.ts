import { session } from '../auth/session';
import { ApiError, requestJson, type RequestOptions } from './http';
import type { Board, BoardDetail, CaseItem, LoginOption, OutboxItem, UploadedModel } from './types';

/** Authenticated call; on 401 gets a fresh token once and retries. */
async function call<T>(path: string, opts: Omit<RequestOptions, 'token'> = {}): Promise<T> {
  const token = await session.getAccessToken();
  try {
    return await requestJson<T>(path, { ...opts, token });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      session.invalidate();
      return requestJson<T>(path, { ...opts, token: await session.getAccessToken() });
    }
    throw e;
  }
}

/** Authenticated non-JSON request (uploads, binary downloads) with the same one-shot 401 retry. */
async function raw(path: string, init: RequestInit): Promise<Response> {
  const send = async () => {
    const token = await session.getAccessToken();
    try {
      return await fetch(path, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new ApiError(0, 'Cannot reach the medraw server');
    }
  };
  let res = await send();
  if (res.status === 401) {
    session.invalidate();
    res = await send();
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(res.status, body?.error ?? `Request failed (${res.status})`);
  }
  return res;
}

export const api = {
  cases: (signal?: AbortSignal) => call<CaseItem[]>('/api/cases', { signal }),
  caseBoards: (caseRef: string, signal?: AbortSignal) =>
    call<Board[]>(`/api/cases/${encodeURIComponent(caseRef)}/boards`, { signal }),
  boards: (kind: 'recent' | 'teaching', signal?: AbortSignal) => call<Board[]>(`/api/boards?kind=${kind}`, { signal }),
  board: (id: string, signal?: AbortSignal) => call<BoardDetail>(`/api/boards/${encodeURIComponent(id)}`, { signal }),
  createBoard: (title: string, caseRef: string | null) =>
    call<Board>('/api/boards', { method: 'POST', body: { title, caseRef } }),
  renameBoard: (id: string, title: string) =>
    call<Board>(`/api/boards/${encodeURIComponent(id)}`, { method: 'PATCH', body: { title } }),
  deleteBoard: (id: string) => call<void>(`/api/boards/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  models: (signal?: AbortSignal) => call<UploadedModel[]>('/api/models', { signal }),
  uploadModel: async (file: File, title: string): Promise<UploadedModel> => {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('title', title);
    return (await raw('/api/models', { method: 'POST', body: form })).json() as Promise<UploadedModel>;
  },
  uploadImage: async (boardId: string, blob: Blob, role: 'display' | 'original') => {
    const form = new FormData();
    form.append('file', blob, 'image');
    form.append('role', role);
    const res = await raw(`/api/boards/${encodeURIComponent(boardId)}/images`, { method: 'POST', body: form });
    return (await res.json()) as { assetId: string; mime: string; byteSize: number };
  },
  assetBlob: async (assetId: string): Promise<Blob> =>
    (await raw(`/api/assets/${encodeURIComponent(assetId)}/content`, { method: 'GET' })).blob(),
  assetBytes: async (assetId: string): Promise<ArrayBuffer> =>
    (await raw(`/api/assets/${encodeURIComponent(assetId)}/content`, { method: 'GET' })).arrayBuffer(),
  outbox: (signal?: AbortSignal) => call<OutboxItem[]>('/api/dev/outbox', { signal }),
  devUsers: (signal?: AbortSignal) => requestJson<LoginOption[]>('/api/auth/dev/users', { signal }),
};
