import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { boot } from '@/app/boot';
import './index.css';

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing');

void boot(createRoot(container), async () => {
  // Validates VITE_* variables; a bad value shows the startup error screen.
  await import('@/app/env');
  // Literal env check so the production build drops the fake API (ADR-0004, check-bundle).
  if (import.meta.env.VITE_USE_FAKE_DATA === 'true') {
    const { startFakeApi } = await import('@/fake/browser');
    await startFakeApi();
  }
  const [{ router }, { queryClient }] = await Promise.all([
    import('@/app/router'),
    import('@/app/query-client'),
  ]);
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>
  );
});
