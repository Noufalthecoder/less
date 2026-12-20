import { expect, test } from '@playwright/test';
import { cleanupBoards, drawRect, elements, newBoard, saved, waitReady } from './helpers';

// Worst-case numbers from CLAUDE.md section 5. Slow by nature, so it runs only with MEDRAW_PERF=1.
test.afterEach(cleanupBoards);

test('2,000-element board: saves, reopens and stays responsive with a second user', async ({ browser }) => {
  test.skip(!process.env.MEDRAW_PERF, 'set MEDRAW_PERF=1 to run');
  test.setTimeout(180_000);
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const url = await newBoard(a);
  await drawRect(a, 300, 300);
  await saved(a);

  // Clone the drawn rectangle into a 50 x 40 grid in one scene update (like a large paste, C10).
  const t0 = Date.now();
  await a.evaluate(() => {
    const api = (window as any).__medraw.api;
    const [seed] = api.getSceneElements();
    const many = [];
    for (let i = 0; i < 1999; i++) {
      many.push({ ...seed, id: `perf-${i}`, x: (i % 50) * 190, y: Math.floor(i / 50) * 130 + 200, index: null, version: 1,
        versionNonce: i + 1, seed: i + 7 });
    }
    api.updateScene({ elements: [...api.getSceneElementsIncludingDeleted(), ...many] });
  });
  await expect.poll(() => elements(a).then((e) => e.length), { timeout: 30_000 }).toBe(2000);
  await expect(a.getByTestId('status-pill')).toHaveText('All changes saved', { timeout: 60_000 });
  const saveMs = Date.now() - t0;
  const docKb = Math.round((await a.evaluate(() => (window as any).__medraw.docBytes())) / 1024);

  // Second user opens the full board.
  const t1 = Date.now();
  await b.goto(url);
  await waitReady(b);
  await expect.poll(() => elements(b).then((e) => e.length), { timeout: 60_000 }).toBe(2000);
  const coldOpenMs = Date.now() - t1;

  // Reopen with the offline copy already on the device (the "cached" case).
  const t2 = Date.now();
  await a.reload();
  await waitReady(a);
  await expect.poll(() => elements(a).then((e) => e.length), { timeout: 60_000 }).toBe(2000);
  const cachedOpenMs = Date.now() - t2;
  await expect(a.getByTestId('status-pill')).toHaveText('All changes saved', { timeout: 60_000 });

  // Frame pacing while A drags a shape and B waves the cursor around.
  await a.evaluate(() => {
    const w = window as any;
    w.__frames = [];
    let last = performance.now();
    const tick = (now: number) => {
      w.__frames.push(now - last);
      last = now;
      w.__raf = requestAnimationFrame(tick);
    };
    w.__raf = requestAnimationFrame(tick);
  });
  await a.keyboard.press('Escape');
  await a.keyboard.press('1');
  await a.mouse.move(380, 350);
  await a.mouse.down();
  for (let i = 0; i < 60; i++) {
    await a.mouse.move(380 + i * 6, 350 + (i % 10) * 4);
    if (i % 3 === 0) await b.mouse.move(300 + i * 5, 300 + i * 3);
  }
  await a.mouse.up();
  const frames: number[] = await a.evaluate(() => {
    const w = window as any;
    cancelAnimationFrame(w.__raf);
    return w.__frames;
  });
  const sorted = frames.slice(5).sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  await expect(a.getByTestId('status-pill')).toHaveText('All changes saved', { timeout: 60_000 });
  await expect.poll(() => elements(b).then((e) => e.length)).toBe(2000);

  console.log('PERF ' + JSON.stringify({ elements: 2000, saveMs, docKb, coldOpenMs, cachedOpenMs,
    dragFrameMsMedian: Math.round(median * 10) / 10, dragFrameMsP95: Math.round(p95 * 10) / 10, medianFps: Math.round(1000 / Math.max(median, 1)) }));
  expect(docKb).toBeLessThan(2048);
});
