import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('env', () => {
  // tests/setup.ts already loaded env (through the API client): start each test from a fresh module.
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('treats an empty VITE_API_BASE_URL as not set', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    const { env } = await import('./env');
    expect(env.apiBaseUrl).toBe('');
  });

  it('reads a valid base URL', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test/api/v1');
    const { env } = await import('./env');
    expect(env.apiBaseUrl).toBe('https://api.example.test/api/v1');
  });

  it('rejects a malformed base URL', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'not a url');
    await expect(import('./env')).rejects.toThrow();
  });
});
