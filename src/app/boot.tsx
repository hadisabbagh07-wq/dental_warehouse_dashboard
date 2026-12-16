import type { ReactElement } from 'react';
import type { Root } from 'react-dom/client';
import { supportsJsonSource } from '@/core/api/exact-json';
import { StartupError } from './startup-error';
import { UnsupportedBrowser } from './unsupported-browser';

/**
 * Renders the app, or a screen that says why it can't start. `loadApp` does everything that can
 * fail at startup (env validation, fake API, route modules), so a failure there shows
 * StartupError instead of a blank page.
 */
export async function boot(root: Root, loadApp: () => Promise<ReactElement>): Promise<void> {
  // Exact money parsing needs JSON.parse source text access (ADR-0001).
  if (!supportsJsonSource()) {
    root.render(<UnsupportedBrowser />);
    return;
  }
  let app: ReactElement;
  try {
    app = await loadApp();
  } catch {
    // No console here (no-console); the error state tells the user what to do.
    root.render(<StartupError />);
    return;
  }
  root.render(app);
}
