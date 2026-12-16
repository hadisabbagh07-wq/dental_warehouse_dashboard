import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from '@/app/router';
import { UnsupportedBrowser } from '@/app/unsupported-browser';
import { supportsJsonSource } from '@/core/api/exact-json';
import '@/app/env'; // validates VITE_* variables at boot
import './index.css';

async function boot(): Promise<void> {
  const container = document.getElementById('root');
  if (!container) throw new Error('#root is missing');
  const root = createRoot(container);

  // Exact money parsing needs JSON.parse source text access (ADR-0001).
  if (!supportsJsonSource()) {
    root.render(<UnsupportedBrowser />);
    return;
  }

  // Literal env check so the production build drops the fake API (ADR-0004, check-bundle).
  if (import.meta.env.VITE_USE_FAKE_DATA === 'true') {
    const { startFakeApi } = await import('@/fake/browser');
    await startFakeApi();
  }

  root.render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

void boot();
