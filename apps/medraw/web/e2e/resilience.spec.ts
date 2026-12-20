import { expect, test } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanupBoards, drawRect, elements, newBoard, saved, waitReady } from './helpers';

// Stops and restarts the local sync server, so it only runs when asked: MEDRAW_RESILIENCE=1.
const SYNC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../sync');

function stopSync() {
  execSync('lsof -ti tcp:1234 -sTCP:LISTEN | xargs kill 2>/dev/null || true', { shell: '/bin/bash' });
}

function startSync() {
  const child = spawn('npm', ['run', 'start'], { cwd: SYNC_DIR, detached: true, stdio: 'ignore' });
  child.unref();
}

test.afterEach(cleanupBoards);

test('sync server restart loses nothing (N4)', async ({ page, browser }) => {
  test.skip(!process.env.MEDRAW_RESILIENCE, 'set MEDRAW_RESILIENCE=1 to run');
  test.setTimeout(120_000);
  const url = await newBoard(page);
  await drawRect(page, 300, 300);
  await saved(page);

  stopSync();
  await expect(page.getByTestId('status-pill')).toContainText('Offline', { timeout: 30_000 });
  await drawRect(page, 600, 300);
  await expect(page.getByTestId('status-pill')).toContainText('unsent');
  expect((await elements(page)).length).toBe(2);

  startSync();
  await expect(page.getByTestId('status-pill')).toHaveText('All changes saved', { timeout: 60_000 });

  const other = await (await browser.newContext()).newPage();
  await other.goto(url);
  await waitReady(other);
  await expect.poll(() => elements(other).then((e) => e.length)).toBe(2);
});
