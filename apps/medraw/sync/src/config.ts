import type { SyncLimits } from './medrawExtension.js';

export interface SyncConfig {
  port: number;
  /** Interface to listen on: loopback locally, 0.0.0.0 inside a container. */
  host: string;
  backendUrl: string;
  internalSecret: string;
  storeDebounceMs: number;
  storeMaxDebounceMs: number;
  retryFailedEveryMs: number;
  backendTimeoutMs: number;
  limits?: SyncLimits;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): SyncConfig {
  const secret = env.MEDRAW_INTERNAL_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('MEDRAW_INTERNAL_SECRET missing or too short (run scripts/db-setup)');
  }
  return {
    port: Number(env.MEDRAW_SYNC_PORT ?? 1234),
    host: env.MEDRAW_SYNC_HOST ?? '127.0.0.1',
    backendUrl: (env.MEDRAW_BACKEND_URL ?? 'http://localhost:8080').replace(/\/$/, ''),
    internalSecret: secret,
    storeDebounceMs: 300,
    storeMaxDebounceMs: 1000,
    retryFailedEveryMs: 3000,
    backendTimeoutMs: 10000,
  };
}
