/** Stateless messages from the sync server. Keep in step with sync/src/protocol.ts. */
export const CLIENT_SCHEMA_VERSION = 1;

export type ServerMessage =
  | { type: 'hello'; schemaVersion: number; access: string; readOnly: boolean; savedSv: string | null }
  | { type: 'saved'; sv: string; seq: number }
  | { type: 'save-failed' }
  | { type: 'board-gone' }
  | { type: 'board-full' };

export const docNameFor = (boardId: string) => `board:${boardId}`;

export function parseServerMessage(payload: string): ServerMessage | null {
  try {
    const m = JSON.parse(payload) as ServerMessage;
    return m && typeof m.type === 'string' ? m : null;
  } catch {
    return null;
  }
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
