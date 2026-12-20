import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

declare const process: { env: Record<string, string | undefined> };

// Same-origin proxies: the browser only ever talks to this dev server (no outside hosts).
export default defineConfig({
  plugins: [react()],
  envDir: '..',
  // The second-user server (scripts/dev-run, MEDRAW_WEB2_PORT) gets its own cache so the two never collide.
  cacheDir: process.env.MEDRAW_WEB_CACHE ?? 'node_modules/.vite',
  server: {
    // Inside the less-paperflite monorepo medraw serves on :5180 (5173 is taken by other tools).
    port: Number(process.env.MEDRAW_WEB_PORT ?? 5180),
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8080', changeOrigin: false },
      '/sync': { target: 'ws://127.0.0.1:1234', ws: true, rewrite: (p: string) => p.replace(/^\/sync/, '') },
    },
  },
  build: { chunkSizeWarningLimit: 4096 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as never);
