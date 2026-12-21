import type { RouteObject } from 'react-router';
import { AuthGate } from '@/features/auth/components/auth-gate';
import { LoginPage } from '@/features/auth/pages/login-page';
import { OverviewPage } from '@/features/overview/pages/overview-page';
import { ProductsPage } from '@/features/products/pages/products-page';
import { AppShell } from './layout/app-shell';
import { navItems } from './layout/nav-items';
import { NotFoundPage } from './not-found-page';
import { StubPage } from './stub-page';

/** One route per sidebar item (stubs until each phase lands), plus not-found. */
const built: Record<string, RouteObject> = {
  '/': { index: true, element: <OverviewPage /> },
  '/products': {
    path: 'products',
    children: [{ index: true, element: <ProductsPage /> }],
  },
};

const pageRoutes: RouteObject[] = [
  ...navItems.map(
    (item): RouteObject =>
      built[item.path] ?? { path: item.path.slice(1), element: <StubPage title={item.label} /> },
  ),
  { path: '*', element: <NotFoundPage /> },
];

/** The app's routes (the dev gallery is added in router.tsx). */
export function appRoutes(): RouteObject[] {
  return [
    { path: '/login', element: <LoginPage /> },
    // Every page except /login (and the dev gallery) sits behind the super-admin gate.
    { element: <AuthGate />, children: [{ element: <AppShell />, children: pageRoutes }] },
  ];
}
