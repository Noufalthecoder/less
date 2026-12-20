import { Server } from '@hocuspocus/server';
import { BackendClient } from './backend.js';
import { loadConfig } from './config.js';
import { MedrawExtension } from './medrawExtension.js';

export function createServer(config = loadConfig()) {
  const backend = new BackendClient(config.backendUrl, config.internalSecret, config.backendTimeoutMs);
  return new Server({
    port: config.port,
    address: config.host,
    name: 'medraw-sync',
    quiet: true,
    debounce: config.storeDebounceMs,
    maxDebounce: config.storeMaxDebounceMs,
    unloadImmediately: false,
    // Frames larger than any legitimate message are refused by the socket itself, before they are buffered.
    websocketOptions: { maxPayload: 6 * 1024 * 1024 },
    extensions: [new MedrawExtension(backend, config.retryFailedEveryMs, console, config.limits, config.internalSecret)],
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  const server = createServer(config);
  await server.listen();
  console.info(`[medraw-sync] listening on ws://${config.host}:${config.port}, backend ${config.backendUrl}`);
}
