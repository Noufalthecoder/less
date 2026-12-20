import { expect, test } from '@playwright/test';
import { cleanupBoards, drawRect, elements, ghostCount, newBoard, saved, track, waitReady } from './helpers';

test.afterEach(cleanupBoards);

test('opens straight onto a board without any login and keeps the drawing after refresh', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname;
    if (!['localhost', '127.0.0.1'].includes(host) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url());
  });
  await newBoard(page);
  await expect(page.getByTestId('user-chip')).toContainText('Guest');
  await drawRect(page, 400, 300);
  await expect.poll(() => elements(page).then((e) => e.length)).toBe(1);
  const [rect] = await elements(page);
  expect(rect.type).toBe('rectangle');
  expect(rect.roughness).toBe(0);
  await saved(page);

  await page.reload();
  await waitReady(page);
  await expect.poll(() => elements(page).then((e) => e.map((x) => x.id))).toEqual([rect.id]);
  await saved(page);
  expect(outside).toEqual([]);
});

test('two people on one board see each other live, with names', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);

  await drawRect(a, 400, 300);
  await expect.poll(() => elements(b).then((e) => e.length)).toBe(1);
  await drawRect(b, 700, 420);
  await expect.poll(() => elements(a).then((e) => e.length)).toBe(2);
  await expect(a.getByTestId('avatars').locator('.md-avatar')).toHaveCount(2);

  // Undo on A removes only A's own shape, never B's.
  await a.keyboard.press('Escape');
  await a.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => elements(a).then((e) => e.length)).toBe(1);
  await expect.poll(() => elements(b).then((e) => e.length)).toBe(1);
  const left = (await elements(b))[0];
  expect(left.x).toBeGreaterThan(500);
  await saved(a);
  await saved(b);
});

test('same user in two tabs merges like two users (N6)', async ({ context }) => {
  const one = await context.newPage();
  const url = await newBoard(one);
  const two = await context.newPage();
  await two.goto(url);
  await waitReady(two);
  await drawRect(one, 300, 300);
  await drawRect(two, 650, 300);
  await expect.poll(() => elements(one).then((e) => e.length)).toBe(2);
  await expect.poll(() => elements(two).then((e) => e.length)).toBe(2);
  await expect(one.getByTestId('avatars').locator('.md-avatar')).toHaveCount(1);
});

test('keeps drawing offline, shows unsent changes, merges on reconnect (N1)', async ({ browser }) => {
  const ctxA = await browser.newContext();
  const a = await ctxA.newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);
  await drawRect(a, 300, 250);
  await expect.poll(() => elements(b).then((e) => e.length)).toBe(1);
  await saved(a);

  await ctxA.setOffline(true);
  await expect(a.getByTestId('status-pill')).toContainText('Offline');
  await drawRect(a, 300, 450);
  await drawRect(b, 800, 250);
  await expect(a.getByTestId('status-pill')).toContainText('unsent');
  await expect(a.getByTestId('offline-banner')).toBeVisible();
  expect((await elements(a)).length).toBe(2);

  await ctxA.setOffline(false);
  await expect.poll(() => elements(a).then((e) => e.length), { timeout: 40_000 }).toBe(3);
  await expect.poll(() => elements(b).then((e) => e.length), { timeout: 40_000 }).toBe(3);
  await saved(a);
});

// Patient cases are hidden on the home page for now (SHOW_PATIENT_CASES in HomePage.tsx).
test.skip('home lists cases from the mock hospital system and creates a case board', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('cell', { name: 'Bed 12 - post-op review', exact: true })).toBeVisible();
  await page.getByRole('row', { name: /Bed 12 - post-op review/ }).getByRole('button', { name: 'New board' }).click();
  await page.getByRole('button', { name: 'Create board' }).click();
  await page.waitForURL(/\/b\//);
  await waitReady(page);
  track(page);
  await expect(page.locator('.md-topbar')).toContainText('Test Patient Alpha');
});

test('others see pen ink while it is still being drawn (ghost ink), then the final stroke', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);

  await a.keyboard.press('p');
  await a.mouse.move(400, 300);
  await a.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await a.mouse.move(400 + i * 15, 300 + (i % 2) * 20);
    await a.waitForTimeout(30);
  }
  await expect.poll(() => ghostCount(b)).toBe(1);
  expect((await elements(b)).length).toBe(0);
  await a.mouse.up();
  await expect.poll(() => elements(b).then((e) => e.map((x) => x.type))).toEqual(['freedraw']);
  await expect.poll(() => ghostCount(b)).toBe(0);
  await saved(a);
});

test('a board deleted by its owner tells the other person and stops saving (P5)', async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  const guest = await (await browser.newContext()).newPage();
  const url = await newBoard(owner);
  await guest.goto(url);
  await waitReady(guest);
  await drawRect(owner, 300, 300);
  await expect.poll(() => elements(guest).then((e) => e.length)).toBe(1);
  await saved(owner);

  // The other person is told at once, without having to make a change first.
  await cleanupBoards();
  await expect(guest.getByTestId('deleted-banner')).toBeVisible({ timeout: 3000 });
  await drawRect(guest, 600, 300);
  await expect(guest.getByTestId('status-pill')).not.toHaveText('All changes saved');
  await guest.goto('/');
  await guest.goto(url);
  await expect(guest.getByText('This board does not exist or was removed.')).toBeVisible();
});

test('a token refresh does not reload the board: undo history and the canvas survive', async ({ page }) => {
  await newBoard(page);
  await drawRect(page, 300, 300);
  await drawRect(page, 600, 300);
  await saved(page);
  await page.evaluate(() => {
    (document.querySelector('.excalidraw') as any).__sameInstance = true;
  });
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => (window as any).__medraw.refreshSession());
    await page.waitForTimeout(250);
  }
  expect(await page.evaluate(() => (document.querySelector('.excalidraw') as any)?.__sameInstance === true)).toBe(true);
  expect((await elements(page)).length).toBe(2);
  await page.keyboard.press('Escape');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => elements(page).then((e) => e.length)).toBe(1);
  await saved(page);
});

test('malformed or script-carrying elements from another client are ignored, not rendered', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  a.on('pageerror', (e) => errors.push(e.message));
  const url = await newBoard(a);
  await b.goto(url);
  await waitReady(b);
  await drawRect(a, 300, 300);
  await expect.poll(() => elements(b).then((e) => e.length)).toBe(1);

  // B behaves like a modified client and writes raw entries straight into the shared document.
  await b.evaluate(() => {
    const { doc } = (window as any).__medraw;
    const map = doc.getMap('elements');
    const YMap = map.values().next().value.constructor;
    const put = (id: string, fields: Record<string, unknown>) => {
      const m = new YMap();
      for (const [k, v] of Object.entries({ id, x: 10, y: 10, width: 200, height: 100, index: 'zz', isDeleted: false, ...fields })) m.set(k, v);
      map.set(id, m);
    };
    doc.transact(() => {
      put('evil-frame', { type: 'iframe', customData: { generationData: { status: 'done', html: '<script>parent.__pwned = true</script>' } } });
      put('evil-stroke', { type: 'freedraw' });
      put('evil-text', { type: 'text' });
      put('evil-number', { type: 'rectangle', x: 'NaN' });
    });
  });
  await b.waitForTimeout(800);
  await drawRect(a, 600, 300);
  await expect.poll(() => elements(a).then((e) => e.map((x) => x.type))).toEqual(['rectangle', 'rectangle']);
  expect(await a.evaluate(() => (window as any).__pwned === true)).toBe(false);
  expect(await a.locator('iframe').count()).toBe(0);
  await expect(a.getByTestId('canvas')).toHaveAttribute('data-ready', 'true');
  expect(errors).toEqual([]);
  await saved(a);
});

test('a site with an access code asks for it once, refuses a wrong one and then opens normally', async ({ page }) => {
  // The local backend has no code set, so the gate is simulated at the network edge exactly as the server answers.
  await page.route('**/api/auth/guest', async (route) => {
    const given = (route.request().postDataJSON() as { accessCode?: string | null }).accessCode;
    if (given === 'ward-7-secret') return route.continue();
    const body = given ? { error: 'that access code is not right', code: 'access_code_wrong' } : { error: 'this site needs an access code', code: 'access_code_required' };
    return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/');
  await expect(page.getByTestId('access-gate')).toBeVisible();
  await page.getByTestId('access-code').fill('guess');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('not right');
  expect(await page.evaluate(() => localStorage.getItem('medraw.accessCode'))).toBeNull();

  await page.getByTestId('access-code').fill('ward-7-secret');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('access-gate')).toHaveCount(0);
  await expect(page.getByTestId('user-chip')).toContainText('Guest');

  // The code is remembered: a later visit goes straight in.
  await page.reload();
  await expect(page.getByTestId('user-chip')).toContainText('Guest');
  await expect(page.getByTestId('access-gate')).toHaveCount(0);
});
