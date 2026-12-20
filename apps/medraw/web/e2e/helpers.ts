import { expect, type Page } from '@playwright/test';

export interface SceneEl {
  id: string;
  type: string;
  x: number;
  isDeleted: boolean;
  strokeColor: string;
  roughness: number;
}

/** Live (non-deleted) elements straight from the Excalidraw API of that page. */
export async function elements(page: Page): Promise<SceneEl[]> {
  return page.evaluate(() => {
    const m = (window as any).__medraw;
    return m ? m.api.getSceneElements().filter((e: any) => !e.id.startsWith('ghost:')).map((e: any) => ({ id: e.id, type: e.type, x: e.x, isDeleted: e.isDeleted,
      strokeColor: e.strokeColor, roughness: e.roughness })) : [];
  });
}

export async function waitReady(page: Page) {
  await expect(page.getByTestId('canvas')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.excalidraw canvas.interactive')).toBeVisible();
}

const created: { page: Page; id: string }[] = [];

export function track(page: Page) {
  const id = page.url().split('/b/')[1];
  if (id) created.push({ page, id });
}

export async function newBoard(page: Page): Promise<string> {
  await page.goto('/new');
  await page.waitForURL(/\/b\/[0-9a-f-]{36}$/);
  await waitReady(page);
  track(page);
  return page.url();
}

/** Soft-deletes boards made by a test (as their owner) so local data stays tidy. */
export async function cleanupBoards() {
  for (const { page, id } of created.splice(0)) {
    if (page.isClosed()) continue;
    await page.evaluate(async (boardId) => {
      const guest = await fetch('/api/auth/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestKey: localStorage.getItem('medraw.guestKey') }),
      }).then((r) => r.json());
      localStorage.setItem('medraw.refreshToken', guest.session.refreshToken);
      await fetch(`/api/boards/${boardId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${guest.session.accessToken}` } });
    }, id).catch(() => undefined);
  }
}

/** Draws a rectangle by pressing R and dragging on the canvas. */
export async function drawRect(page: Page, x: number, y: number, w = 160, h = 100) {
  await page.keyboard.press('r');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + w / 2, y + h / 2, { steps: 4 });
  await page.mouse.move(x + w, y + h, { steps: 4 });
  await page.mouse.up();
}

/** Number of other people's in-progress strokes currently previewed on this page. */
export async function ghostCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const m = (window as any).__medraw;
    return m ? m.api.getSceneElements().filter((e: any) => e.id.startsWith('ghost:')).length : 0;
  });
}

export const saved = (page: Page) => expect(page.getByTestId('status-pill')).toHaveText('All changes saved');
