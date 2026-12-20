import { defineConfig } from '@playwright/test';

// Expects the three apps to be running (scripts/dev-run).
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${process.env.MEDRAW_WEB_PORT ?? 5180}`, viewport: { width: 1280, height: 800 }, trace: 'retain-on-failure' },
});
