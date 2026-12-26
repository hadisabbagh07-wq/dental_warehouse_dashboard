import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { server } from '@/fake/node';
import { resetFakeDb } from '@/fake/reset';

// jsdom gaps used by real components (real browsers are covered by Playwright):
// <dialog>.showModal/close, and ResizeObserver (Recharts' ResponsiveContainer).
if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
if (typeof globalThis.ResizeObserver === 'undefined') {
  // No layout in jsdom: nothing ever resizes, so observing does nothing.
  const noop = (): void => undefined;
  globalThis.ResizeObserver = class {
    observe = noop;
    unobserve = noop;
    disconnect = noop;
  };
}

// Fixed clock, the same instant as the e2e tests (e2e/fixtures.ts FIXED_NOW): the fake ledger has
// fixed invoice dates, so "overdue" and "this month" must not depend on the day the suite runs.
// Only Date is faked; timers stay real so user-event and React Query keep working.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T07:00:00Z') });

// Tests run as on the real API (every fake-only feature off) unless a test turns one on.
const realApiCapabilities = { ...capabilities };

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
  Object.assign(capabilities, realApiCapabilities);
});
afterAll(() => {
  server.close();
});
