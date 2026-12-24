import { createBrowserRouter, type RouteObject } from 'react-router';
import { noticeForSessionEnd } from '@/features/auth/components/login-notice';
import { setUnauthorizedHandler } from './api';
import { queryClient } from './query-client';
import { appRoutes } from './routes';

const routes: RouteObject[] = appRoutes();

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

// Any 401 (or a deactivated account): the client has cleared the session; drop cached data, go to /login.
setUnauthorizedHandler((reason) => {
  queryClient.clear();
  if (router.state.location.pathname !== '/login') {
    void router.navigate('/login', { replace: true, state: { notice: noticeForSessionEnd(reason) } });
  }
});
