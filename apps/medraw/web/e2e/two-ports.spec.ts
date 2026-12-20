import { expect, test } from '@playwright/test';
import { cleanupBoards, drawRect, elements, newBoard, saved, waitReady } from './helpers';

test.afterEach(cleanupBoards);

// The second port (5181 by default) is a separate origin, so one ordinary browser holds two different guest users.
test('two ports are two users on the same canvas', async ({ context }) => {
  const first = await context.newPage();
  const url = await newBoard(first);
  const second = await context.newPage();
  await second.goto(url.replace(`:${process.env.MEDRAW_WEB_PORT ?? 5180}`, `:${process.env.MEDRAW_WEB2_PORT ?? 5181}`));
  await waitReady(second);

  const nameA = await first.getByTestId('user-chip').innerText();
  const nameB = await second.getByTestId('user-chip').innerText();
  expect(nameA).not.toBe(nameB);
  await expect(first.getByTestId('avatars').locator('.md-avatar')).toHaveCount(2);

  await drawRect(first, 300, 300);
  await expect.poll(() => elements(second).then((e) => e.length)).toBe(1);
  await drawRect(second, 650, 300);
  await expect.poll(() => elements(first).then((e) => e.length)).toBe(2);
  await saved(first);
  await saved(second);
});
