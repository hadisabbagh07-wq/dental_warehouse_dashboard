import { createApiClient, createAuthTransport } from '@/core/api';
import { env } from './env';

/** Session transport chosen by `VITE_AUTH_MODE` (ADR-0003). */
export const transport = createAuthTransport(env.authMode);

let unauthorizedHandler: () => void = () => undefined;

/** The router registers where a 401 leads (clear caches, go to /login). */
export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export const apiClient = createApiClient({
  baseURL: env.apiBaseUrl,
  transport,
  onUnauthorized: () => {
    unauthorizedHandler();
  },
  // Tests don't wait between GET retries.
  ...(import.meta.env.MODE === 'test' ? { retryDelaysMs: [0, 0] } : {}),
});
