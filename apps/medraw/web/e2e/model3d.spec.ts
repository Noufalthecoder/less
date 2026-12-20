import { expect, test, type Page } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanupBoards, newBoard, saved, waitReady } from './helpers';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.env.MEDRAW_SHOTS;

test.afterEach(cleanupBoards);

interface ModelEl {
  id: string;
  x: number;
  width: number;
  customData: { modelId: string; credit: string; hidden: string[]; camera: { position: number[] }; pins: { label: string; point: number[] }[] };
}

async function models(page: Page): Promise<ModelEl[]> {
  return page.evaluate(() => {
    const m = (window as any).__medraw;
    // Pins are stored one key per pin ("pin:<id>"); present them as a list for the assertions.
    const withPins = (cd: any) => ({ ...cd, pins: Object.keys(cd).filter((k) => k.startsWith('pin:')).sort()
      .map((k) => ({ id: k.slice(4), ...cd[k] })) });
    return m ? m.api.getSceneElements().filter((e: any) => e.type === 'embeddable')
      .map((e: any) => ({ id: e.id, x: e.x, width: e.width, customData: withPins(e.customData) })) : [];
  });
}

/** Camera of the live Three.js view on that page (not the stored one). */
async function liveCamera(page: Page, id: string): Promise<number[] | null> {
  return page.evaluate((elementId) => {
    const stage = (window as any).__medrawModels?.[elementId];
    return stage ? stage.getCamera().position : null;
  }, id);
}

/** Picks a model from the library by its title (the medical library locally, or the simple shapes on a fresh install). */
async function insertModel(page: Page, title = 'Heart') {
  await page.getByTestId('add-model').click();
  await page.locator(`.md-model-tile[data-title="${title}"]`).click();
  await expect(page.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready', { timeout: 20_000 });
}

/** Click the middle of the model once to select it, again to start interacting with it. */
async function activate(page: Page) {
  const box = (await page.getByTestId('model3d').boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.keyboard.press('Escape');
  await page.mouse.click(cx, cy);
  await page.mouse.click(cx, cy);
  await expect(page.getByTestId('model3d')).toHaveClass(/is-active/);
  return { cx, cy, box };
}

const moved = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('a 3D model is placed, rotated live for others, and the final view is saved', async ({ browser }) => {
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

  await insertModel(a);
  await expect(b.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready');
  const [el] = await models(a);
  expect(el.customData.modelId).toMatch(/^(asset:[0-9a-f-]{36}|builtin:heart)$/);
  const start = (await liveCamera(b, el.id))!;
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/model-heart.png` });

  const { cx, cy } = await activate(a);
  await a.mouse.move(cx, cy);
  await a.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await a.mouse.move(cx + i * 12, cy + i * 3);
    await a.waitForTimeout(25);
  }
  // Still holding the mouse: B already sees the rotation, but nothing is stored yet.
  await expect.poll(async () => moved((await liveCamera(b, el.id))!, start)).toBeGreaterThan(0.3);
  expect((await models(b))[0].customData.camera.position).toEqual(el.customData.camera.position);

  await a.mouse.up();
  await expect.poll(async () => moved((await models(b))[0].customData.camera.position, el.customData.camera.position)).toBeGreaterThan(0.3);
  const finalA = (await models(a))[0].customData.camera.position;
  await expect.poll(async () => (await models(b))[0].customData.camera.position).toEqual(finalA);
  await expect.poll(async () => moved((await liveCamera(b, el.id))!, finalA)).toBeLessThan(0.01);
  await saved(a);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/model-rotated.png` });

  await b.reload();
  await waitReady(b);
  await expect(b.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready');
  expect((await models(b))[0].customData.camera.position).toEqual(finalA);
  expect(outside).toEqual([]);
});

test('a pinned label stays on the same spot of the model for everyone', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);
  await insertModel(a);
  await expect(b.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready');

  const { cx, cy } = await activate(a);
  await a.getByTestId('model3d-pin').click();
  await a.mouse.click(cx, cy);
  await a.getByTestId('model3d-label').fill('Left ventricle');
  await a.keyboard.press('Enter');

  await expect.poll(async () => (await models(b))[0].customData.pins.map((p) => p.label)).toEqual(['Left ventricle']);
  const pinned = (await models(b))[0].customData.pins[0].point;
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/model-pin.png` });

  // Rotating changes the camera only; the pin keeps its model coordinates.
  await a.getByTestId('model3d-pin').click();
  await a.mouse.move(cx - 60, cy + 40);
  await a.mouse.down();
  await a.mouse.move(cx + 80, cy + 60, { steps: 8 });
  await a.mouse.up();
  await expect.poll(async () => moved((await models(b))[0].customData.camera.position, [0, 0.35, 3.4])).toBeGreaterThan(0.3);
  expect((await models(b))[0].customData.pins[0].point).toEqual(pinned);

  // After saving a pin and a rotation the model is still interactive, with no extra click.
  await expect(a.getByTestId('model3d')).toHaveClass(/is-active/);
  await a.getByTestId('model3d-reset').click();
  await expect.poll(async () => (await models(b))[0].customData.camera.position).toEqual([0, 0.35, 3.4]);
  expect((await models(b))[0].customData.pins).toHaveLength(1);

  // Undo is one step per action: it brings back the rotated view and keeps the pin.
  await a.keyboard.press('Escape');
  await a.keyboard.press('ControlOrMeta+z');
  await expect.poll(async () => moved((await models(b))[0].customData.camera.position, [0, 0.35, 3.4])).toBeGreaterThan(0.3);
  expect((await models(b))[0].customData.pins.map((p) => p.label)).toEqual(['Left ventricle']);
  await expect(a.locator('.excalidraw-hyperlinkContainer')).toBeHidden();
  await saved(a);
});

test('a .glb file can be imported and placed, and the model follows the board when it pans and zooms', async ({ page }) => {
  await newBoard(page);
  await page.getByTestId('add-model').click();
  await page.getByTestId('model-file').setInputFiles(resolve(HERE, '../public/models/knee.glb'));
  await expect(page.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready');
  const [el] = await models(page);
  expect(el.customData.modelId).toMatch(/^asset:[0-9a-f-]{36}$/);

  // The overlay box must sit exactly on the element through pan and zoom.
  const check = async () => {
    const expected = await page.evaluate((id) => {
      const m = (window as any).__medraw;
      const e = m.api.getSceneElements().find((x: any) => x.id === id);
      const s = m.api.getAppState();
      return { x: (e.x + s.scrollX) * s.zoom.value + s.offsetLeft, y: (e.y + s.scrollY) * s.zoom.value + s.offsetTop,
        w: e.width * s.zoom.value };
    }, el.id);
    const box = (await page.getByTestId('model3d').boundingBox())!;
    expect(Math.abs(box.x - expected.x)).toBeLessThan(3);
    expect(Math.abs(box.y - expected.y)).toBeLessThan(3);
    expect(Math.abs(box.width - expected.w)).toBeLessThan(4);
  };
  await check();
  await page.keyboard.press('Escape');
  await page.mouse.move(200, 600);
  await page.mouse.wheel(120, 90);
  await page.waitForTimeout(150);
  await check();
  await page.keyboard.down('ControlOrMeta');
  await page.mouse.wheel(0, -240);
  await page.keyboard.up('ControlOrMeta');
  await page.waitForTimeout(200);
  await check();

  // Importing a file that is not a .glb is refused with a clear message.
  await page.getByTestId('add-model').click();
  await page.getByTestId('model-file').setInputFiles({ name: 'notes.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('this is not a model') });
  await expect(page.getByRole('alert')).toContainText('Only .glb');
});

test('an off-screen model releases its 3D context and returns with the same view', async ({ page }) => {
  await newBoard(page);
  await insertModel(page, 'Spine');
  const [el] = await models(page);
  const { cx, cy } = await activate(page);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 90, cy + 20, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => moved((await models(page))[0].customData.camera.position, [0, 0.35, 3.4])).toBeGreaterThan(0.3);
  const view = (await models(page))[0].customData.camera.position;
  const isLive = () => page.evaluate((id) => Boolean((window as any).__medrawModels?.[id]), el.id);
  expect(await isLive()).toBe(true);

  // Scroll the board far away: the model leaves the screen and its WebGL context is freed.
  await page.evaluate(() => (window as any).__medraw.api.updateScene({ appState: { scrollX: -6000, scrollY: -6000 } }));
  await expect.poll(isLive).toBe(false);

  await page.evaluate(() => (window as any).__medraw.api.scrollToContent());
  await expect.poll(isLive).toBe(true);
  await expect(page.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready');
  await expect.poll(async () => moved((await liveCamera(page, el.id))!, view)).toBeLessThan(0.01);
});

test('without WebGL the model shows a readable fallback with its pinned labels', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await insertModel(a);
  const { cx, cy } = await activate(a);
  await a.getByTestId('model3d-pin').click();
  await a.mouse.click(cx, cy);
  await a.getByTestId('model3d-label').fill('Aortic arch');
  await a.keyboard.press('Enter');
  await saved(a);

  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : (original as any).call(this, type, ...rest);
    } as typeof original;
  });
  const b = await ctx.newPage();
  await b.goto(url);
  await waitReady(b);
  await expect(b.getByTestId('model3d')).toHaveAttribute('data-phase', 'unsupported');
  await expect(b.getByTestId('model3d')).toContainText('3D view is not available on this device.');
  await expect(b.getByTestId('model3d')).toContainText('Aortic arch');
});

test('the medical library: search in Tamil, real anatomy with named structures, hide parts for everyone, credit shown', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);

  await a.getByTestId('add-model').click();
  const tiles = a.locator('.md-model-tile');
  await expect.poll(() => tiles.count()).toBeGreaterThan(3);
  const libraryCount = await a.locator('.md-model-tile:not([data-testid^="model-builtin"])').count();
  test.skip(libraryCount < 10, 'medical library not published locally (run scripts/model-library/publish.mjs local)');
  await expect(a.locator('.md-model-tile__image:not(.is-empty)').first()).toBeVisible({ timeout: 20_000 });
  await expect(a.locator('.md-model-picker__credits')).toContainText('BodyParts3D');
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/library-picker.png` });

  await a.getByLabel('Search models').fill('இதயம்');
  await expect(tiles).toHaveCount(1);
  await expect(tiles.first()).toContainText('Heart');
  await tiles.first().click();
  await expect(a.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 });
  await expect(b.getByTestId('model3d')).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 });
  await expect(a.getByTestId('model3d')).toHaveAttribute('data-parts', '83');
  expect((await models(b))[0].customData.credit).toContain('BodyParts3D');

  // Hovering names the structure under the pointer.
  const { cx, cy } = await activate(a);
  await a.mouse.move(cx + 6, cy + 6);
  await a.mouse.move(cx, cy);
  await expect(a.getByTestId('model3d-hover')).not.toBeEmpty();
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/library-heart.png` });

  // Hide every artery: the other user's model loses them too.
  await a.getByTestId('model3d-structures').click();
  await a.getByLabel('Search structures').fill('artery');
  const arteryRows = a.getByTestId('model3d-panel').locator('li');
  await expect.poll(() => arteryRows.count()).toBeGreaterThan(5);
  const first = (await arteryRows.first().locator('span').innerText()).trim();
  await a.getByRole('button', { name: `Hide ${first}`, exact: true }).click();
  await expect.poll(async () => (await models(b))[0].customData.hidden).toEqual([first]);
  await a.getByTestId('model3d-show-all').click();
  await expect.poll(async () => (await models(b))[0].customData.hidden).toEqual([]);

  // See-through view is local: nothing changes for the other user.
  await a.getByTestId('model3d-xray').click();
  await expect(a.getByTestId('model3d-xray')).toHaveAttribute('aria-pressed', 'true');
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/library-xray.png` });
  await a.getByTestId('model3d-info').click();
  await expect(a.getByTestId('model3d-about')).toContainText('83 structures');
  await expect(a.getByTestId('model3d-about')).toContainText('BodyParts3D');
  await saved(a);
});
