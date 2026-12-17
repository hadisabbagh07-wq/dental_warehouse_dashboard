import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { transport } from '@/app/api';
import { server } from '@/fake/node';
import { resetFakeDb } from '@/fake/reset';

// Every test runs against MSW; an unhandled request is a test failure, never a real network call.
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetFakeDb();
  transport.clear();
  window.sessionStorage.clear();
});
afterAll(() => {
  server.close();
});
