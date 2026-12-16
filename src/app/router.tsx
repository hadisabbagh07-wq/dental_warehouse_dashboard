import { createBrowserRouter, type RouteObject } from 'react-router';
import { ComingSoonPage } from './coming-soon-page';

const routes: RouteObject[] = [{ path: '/', element: <ComingSoonPage /> }];

// Dev/e2e only. The literal env check lets the production build drop the gallery chunk entirely.
if (import.meta.env.VITE_ENABLE_GALLERY === 'true') {
  routes.push({
    path: '/gallery',
    lazy: async () => {
      const { GalleryPage } = await import('@/gallery/gallery-page');
      return { Component: GalleryPage };
    },
  });
}

routes.push({ path: '*', element: <ComingSoonPage /> });

export const router = createBrowserRouter(routes);
