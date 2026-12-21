import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default defineConfig((env) =>
  mergeConfig(viteConfig({ ...env, mode: 'test' }), {
    test: {
      environment: 'jsdom',
      // Same origin as VITE_API_BASE_URL in .env.test, so jsdom's XHR sends no CORS preflight.
      environmentOptions: { jsdom: { url: 'http://localhost/' } },
      setupFiles: ['./tests/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      coverage: {
        provider: 'v8',
        include: ['src/core/money/**', 'src/core/dates/**', 'src/core/pricing/**', 'src/core/permissions/**'],
        exclude: ['**/*.test.ts', '**/index.ts'],
        reporter: ['text-summary', 'text', 'json-summary'],
        thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
      },
    },
  }),
);
