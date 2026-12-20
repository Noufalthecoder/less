// Renders a thumbnail for every built model with the real viewer (needs the dev server on :5173).
// Usage (from web/): node scripts/model-library/thumbnails.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { MODELS } from './catalog.mjs';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const built = resolve(web, '../data/model-library');
const served = resolve(web, 'public/library-build');
const base = process.env.MEDRAW_WEB_URL ?? 'http://localhost:5173';
if (!existsSync(resolve(built, 'manifest.json'))) {
  console.error('Run scripts/model-library/build.mjs first.');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(resolve(built, 'manifest.json'), 'utf8'));
mkdirSync(served, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 560, height: 560 } });
try {
  for (const model of manifest.models) {
    cpSync(resolve(built, `${model.id}.glb`), resolve(served, `${model.id}.glb`));
    const view = MODELS.find((m) => m.id === model.id)?.view ?? {};
    const query = new URLSearchParams({ src: `/library-build/${model.id}.glb`, yaw: String(view.yaw ?? 25), pitch: String(view.pitch ?? 8),
      distance: String(view.distance ?? 4.0) });
    await page.goto(`${base}/dev/model-preview?${query}`);
    await page.waitForSelector('[data-testid=model-preview][data-state=ready]', { timeout: 60_000 });
    await page.waitForTimeout(250);
    const dataUrl = await page.evaluate(() => window.__preview.snapshot());
    const info = await page.evaluate(() => window.__preview.info);
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    writeFileSync(resolve(built, `${model.id}.webp`), bytes);
    console.log(`${model.id.padEnd(14)} thumbnail ${(bytes.length / 1024).toFixed(0)} KB  (${info.parts.length} structures in viewer)`);
  }
} finally {
  await browser.close();
  rmSync(served, { recursive: true, force: true });
}
