import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { setUnauthorizedHandler } from '@/app/api';
import { AuthGate } from '../components/auth-gate';
import { noticeForSessionEnd } from '../components/login-notice';
import { LoginPage } from '../pages/login-page';
import { ProtectedProbe } from './protected-probe';

const probeRoutes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { element: <AuthGate />, children: [{ path: '*', element: <ProtectedProbe /> }] },
];

/** Routes in memory, wired like src/app/router.tsx. Defaults to /login + gate + a probe page. */
export function renderAuth(path = '/', routes: RouteObject[] = probeRoutes) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  setUnauthorizedHandler((reason) => {
    queryClient.clear();
    if (router.state.location.pathname !== '/login') {
      void router.navigate('/login', { replace: true, state: { notice: noticeForSessionEnd(reason) } });
    }
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}
