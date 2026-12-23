import { z } from 'zod';

const envSchema = z.object({
  // An empty `VITE_API_BASE_URL=` line counts as not set.
  VITE_API_BASE_URL: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),
  VITE_USE_FAKE_DATA: z.enum(['true', 'false']).default('false'),
  VITE_AUTH_MODE: z.enum(['bearer', 'cookie']).default('bearer'),
  VITE_ENABLE_GALLERY: z.enum(['true', 'false']).default('false'),
});

const parsed = envSchema.parse(import.meta.env);

if (
  parsed.VITE_USE_FAKE_DATA === 'false' &&
  parsed.VITE_API_BASE_URL === undefined &&
  import.meta.env.MODE !== 'test'
) {
  throw new Error('VITE_API_BASE_URL is required when VITE_USE_FAKE_DATA is not "true".');
}

export const env = {
  apiBaseUrl: parsed.VITE_API_BASE_URL ?? '',
  useFakeData: parsed.VITE_USE_FAKE_DATA === 'true',
  authMode: parsed.VITE_AUTH_MODE,
  galleryEnabled: parsed.VITE_ENABLE_GALLERY === 'true',
} as const;

/** The API server's host, named in "تعذّر الاتصال بالخادم" (the fake API shares the page's host). */
export function apiHost(): string {
  return env.apiBaseUrl === '' ? globalThis.location.host : new URL(env.apiBaseUrl).host;
}
