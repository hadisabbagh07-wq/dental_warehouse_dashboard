import { createBrowserRouter, type RouteObject } from 'react-router';
import { AuthGate } from '@/features/auth/components/auth-gate';
import { LoginPage } from '@/features/auth/pages/login-page';
import { setUnauthorizedHandler } from './api';
import { ComingSoonPage } from './coming-soon-page';
import { queryClient } from './query-client';

/** Every page except /login (and the dev gallery) sits behind the super-admin gate. */
const protectedRoutes: RouteObject[] = [
  { index: true, element: <ComingSoonPage /> },
  { path: '*', element: <ComingSoonPage /> },
];

const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { element: <AuthGate />, children: protectedRoutes },
];

// Dev/e2e only. The literal env check lets the production build drop the gallery chunk entirely.
if (import.meta.env.VITE_ENABLE_GALLERY === 'true') {
  routes.unshift({
    path: '/gallery',
    lazy: async () => {
      const { GalleryPage } = await import('@/gallery/gallery-page');
      return { Component: GalleryPage };
    },
  });
}

export const router = createBrowserRouter(routes);

// Any 401: the client has cleared the session; drop cached data and go to /login.
setUnauthorizedHandler(() => {
  queryClient.clear();
  if (router.state.location.pathname !== '/login') {
    void router.navigate('/login', { replace: true, state: { notice: 'session-expired' } });
  }
});
