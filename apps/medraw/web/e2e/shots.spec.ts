import { test } from '@playwright/test';
import { cleanupBoards, drawRect, newBoard, saved } from './helpers';

test.afterEach(cleanupBoards);

const DIR = process.env.MEDRAW_SHOTS;

test('screenshots for visual review', async ({ page }) => {
  test.skip(!DIR, 'set MEDRAW_SHOTS=<dir> to capture');
  await page.goto('/');
  await page.getByRole('heading', { name: 'Boards' }).waitFor();
  await page.screenshot({ path: `${DIR}/home.png`, fullPage: true });
  await newBoard(page);
  await drawRect(page, 420, 300);
  await page.keyboard.press('Escape');
  await saved(page);
  await page.screenshot({ path: `${DIR}/board.png` });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.screenshot({ path: `${DIR}/board-mobile.png` });
  await cleanupBoards();
  await page.goto('/login');
  await page.getByText('Developer sign-in').waitFor();
  await page.screenshot({ path: `${DIR}/login-mobile.png` });
});
