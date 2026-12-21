import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { setUnauthorizedHandler } from '@/app/api';
import { AuthGate } from '../components/auth-gate';
import { LoginPage } from '../pages/login-page';
import { ProtectedProbe } from './protected-probe';

/** The real /login + gate routes in memory, wired like src/app/router.tsx. */
export function renderAuth(path = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { element: <AuthGate />, children: [{ path: '*', element: <ProtectedProbe /> }] },
    ],
    { initialEntries: [path] },
  );
  setUnauthorizedHandler(() => {
    queryClient.clear();
    if (router.state.location.pathname !== '/login') {
      void router.navigate('/login', { replace: true, state: { notice: 'session-expired' } });
    }
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}
