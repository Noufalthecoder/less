import { expect, test, type Page } from '@playwright/test';
import { cleanupBoards, newBoard, saved, waitReady } from './helpers';

test.afterEach(cleanupBoards);

const SECRET = 'SECRET-PATIENT-NAME-RAVI';

/** Builds a JPEG in the page (with a fake name in its EXIF block) and drops it on the canvas like a user would. */
async function dropXray(page: Page, opts: { width?: number; height?: number; seed?: number; x?: number; y?: number } = {}) {
  await page.evaluate(async ({ width, height, seed, x, y, secret }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#111');
    g.addColorStop(1, '#ddd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fff';
    ctx.font = `${Math.round(height / 8)}px sans-serif`;
    ctx.fillText(`chest PA ${seed}`, width / 10, height / 2);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.9));
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    const payload = new TextEncoder().encode(`Exif\0\0${secret}`);
    const out = new Uint8Array(jpeg.length + 4 + payload.length);
    out.set(jpeg.subarray(0, 2), 0);
    out.set([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff], 2);
    out.set(payload, 6);
    out.set(jpeg.subarray(2), 6 + payload.length);
    const file = new File([out], 'xray.jpg', { type: 'image/jpeg' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const target = document.querySelector('.excalidraw canvas.interactive')!;
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
  }, { width: opts.width ?? 2000, height: opts.height ?? 1500, seed: opts.seed ?? 1, x: opts.x ?? 520, y: opts.y ?? 400, secret: SECRET });
}

interface BoardImages {
  elements: { fileId: string; status: string }[];
  loaded: string[];
  refs: Record<string, { assetId: string; originalAssetId?: string; mime: string; width: number; size: number }>;
  docBytes: number;
}

async function boardImages(page: Page): Promise<BoardImages> {
  return page.evaluate(() => {
    const m = (window as any).__medraw;
    return {
      elements: m.api.getSceneElements().filter((e: any) => e.type === 'image').map((e: any) => ({ fileId: e.fileId, status: e.status })),
      loaded: Object.keys(m.api.getFiles()),
      refs: m.doc.getMap('files').toJSON(),
      docBytes: m.docBytes(),
    };
  });
}

/** Downloads a stored asset as the signed-in user and reports what is really in the file. */
async function storedAsset(page: Page, assetId: string) {
  return page.evaluate(async ({ id, secret }) => {
    const guest = await fetch('/api/auth/guest', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestKey: localStorage.getItem('medraw.guestKey') }) }).then((r) => r.json());
    localStorage.setItem('medraw.refreshToken', guest.session.refreshToken);
    const res = await fetch(`/api/assets/${id}/content`, { headers: { Authorization: `Bearer ${guest.session.accessToken}` } });
    const blob = await res.blob();
    const text = new TextDecoder('latin1').decode(await blob.arrayBuffer());
    const bitmap = await createImageBitmap(blob);
    return { status: res.status, type: res.headers.get('content-type'), bytes: blob.size, hasSecret: text.includes(secret),
      hasExif: text.includes('Exif'), width: bitmap.width, height: bitmap.height };
  }, { id: assetId, secret: SECRET });
}

test('an X-ray dropped on the board reaches the other user, with hidden data removed and bytes kept out of the document', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const outside: string[] = [];
  a.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (!['localhost', '127.0.0.1'].includes(host) && !/^(data|blob):/.test(r.url())) outside.push(r.url());
  });
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);

  await dropXray(a);
  await expect.poll(async () => (await boardImages(a)).elements.length).toBe(1);
  await expect.poll(async () => Object.keys((await boardImages(a)).refs).length).toBe(1);
  await expect(a.getByTestId('image-privacy')).toBeVisible();
  if (process.env.MEDRAW_SHOTS) {
    await a.keyboard.press('Escape');
    await a.waitForTimeout(300);
    await a.screenshot({ path: `${process.env.MEDRAW_SHOTS}/image-board.png` });
  }

  // B: same element, and the picture itself has been fetched from our server.
  await expect.poll(async () => (await boardImages(b)).elements.map((e) => e.status)).toEqual(['saved']);
  const imgA = await boardImages(a);
  const fileId = imgA.elements[0].fileId;
  expect(fileId).toMatch(/^[0-9a-f]{64}$/);
  await expect.poll(async () => (await boardImages(b)).loaded).toContain(fileId);

  // The shared document holds a reference, not the image.
  await expect.poll(async () => Boolean((await boardImages(a)).refs[fileId].originalAssetId)).toBe(true);
  const ref = (await boardImages(a)).refs[fileId];
  expect(ref.size).toBeGreaterThan(5_000);
  expect((await boardImages(a)).docBytes).toBeLessThan(4_000);

  // What the server stored: no EXIF, no name; preview scaled down, original at full size.
  const display = await storedAsset(b, ref.assetId);
  const original = await storedAsset(b, ref.originalAssetId!);
  for (const stored of [display, original]) {
    expect(stored.status).toBe(200);
    expect(stored.type).toBe('image/jpeg');
    expect(stored.hasSecret).toBe(false);
    expect(stored.hasExif).toBe(false);
  }
  expect(Math.max(display.width, display.height)).toBeLessThanOrEqual(1440);
  expect(original.width).toBe(2000);
  expect(original.height).toBe(1500);

  // D9: the same picture again is the same file, stored once.
  await dropXray(a, { x: 760, y: 520 });
  await expect.poll(async () => (await boardImages(b)).elements.length).toBe(2);
  const twice = await boardImages(a);
  expect(new Set(twice.elements.map((e) => e.fileId)).size).toBe(1);
  expect(Object.keys(twice.refs)).toHaveLength(1);

  await saved(a);
  await b.reload();
  await waitReady(b);
  await expect.poll(async () => (await boardImages(b)).loaded).toContain(fileId);
  expect(outside).toEqual([]);
});

test('an image added offline stays visible, waits, and is shared after reconnecting', async ({ browser }) => {
  const ctxA = await browser.newContext();
  const a = await ctxA.newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);

  await ctxA.setOffline(true);
  await expect(a.getByTestId('status-pill')).toContainText('Offline');
  await dropXray(a, { width: 900, height: 700, seed: 2 });
  await expect.poll(async () => (await boardImages(a)).elements.length).toBe(1);
  await expect(a.getByTestId('image-waiting')).toBeVisible();
  const fileId = (await boardImages(a)).elements[0].fileId;
  expect((await boardImages(a)).loaded).toContain(fileId);
  expect((await boardImages(b)).elements).toHaveLength(0);

  await ctxA.setOffline(false);
  await expect(a.getByTestId('image-waiting')).toBeHidden({ timeout: 40_000 });
  await expect.poll(async () => (await boardImages(b)).loaded, { timeout: 20_000 }).toContain(fileId);
  await expect.poll(async () => (await boardImages(b)).elements.map((e) => e.status)).toEqual(['saved']);
  await saved(a);
});

test('D8: a failed upload offers a retry, and a refused image says why', async ({ page }) => {
  await newBoard(page);
  let mode: 'down' | 'refuse' | 'ok' = 'down';
  await page.route('**/api/boards/*/images', (route) => {
    if (mode === 'down') return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"storage unavailable"}' });
    if (mode === 'refuse') return route.fulfill({ status: 422, contentType: 'application/json', body: '{"error":"image still contains hidden data (JPEG EXIF/XMP (APP1)); it must be removed before upload"}' });
    return route.continue();
  });

  await dropXray(page, { width: 800, height: 600, seed: 3 });
  await expect(page.getByTestId('image-waiting')).toBeVisible();
  expect(Object.keys((await boardImages(page)).refs)).toHaveLength(0);
  mode = 'ok';
  await page.getByTestId('image-waiting').getByRole('button', { name: 'Retry now' }).click();
  await expect(page.getByTestId('image-waiting')).toBeHidden();
  await expect.poll(async () => Object.keys((await boardImages(page)).refs).length).toBe(1);
  await expect.poll(async () => (await boardImages(page)).elements.map((e) => e.status)).toEqual(['saved']);

  mode = 'refuse';
  await dropXray(page, { width: 700, height: 500, seed: 4, x: 800, y: 520 });
  await expect(page.getByTestId('image-failed')).toContainText('hidden data');
  await expect.poll(async () => (await boardImages(page)).elements.map((e) => e.status).sort()).toEqual(['error', 'saved']);
  mode = 'ok';
  await page.getByTestId('image-failed').getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('image-failed')).toBeHidden();
  await expect.poll(async () => (await boardImages(page)).elements.map((e) => e.status)).toEqual(['saved', 'saved']);
  await saved(page);
});
