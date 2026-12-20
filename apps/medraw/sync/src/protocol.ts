/** Stateless messages from server to clients (JSON strings). Shared shape with web/src/sync/protocol.ts. */
export const CLIENT_SCHEMA_VERSION = 1;

export type ServerMessage =
  | { type: 'hello'; schemaVersion: number; access: string; readOnly: boolean; savedSv: string | null }
  | { type: 'saved'; sv: string; seq: number }
  | { type: 'save-failed' }
  | { type: 'board-gone' }
  | { type: 'board-full' };

export const docNameFor = (boardId: string) => `board:${boardId}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function boardIdFrom(documentName: string): string | null {
  if (!documentName.startsWith('board:')) return null;
  const id = documentName.slice('board:'.length);
  return UUID.test(id) ? id.toLowerCase() : null;
}
