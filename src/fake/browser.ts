import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { browserPassthroughGuard } from './handlers/browser-guard';

/** Marker used by scripts/check-bundle.mjs: must never appear in the production bundle. */
export const FAKE_MARKER = '__FAKE_DB__';

export async function startFakeApi(): Promise<void> {
  const worker = setupWorker(browserPassthroughGuard, ...handlers);
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
  document.documentElement.dataset['fake'] = FAKE_MARKER;
}
