import { Navigate, type RouteObject } from 'react-router';
import { AuthGate } from '@/features/auth/components/auth-gate';
import { LoginPage } from '@/features/auth/pages/login-page';
import { CategoriesPage } from '@/features/categories/pages/categories-page';
import { CustomerDetailsPage } from '@/features/customers/pages/customer-details-page';
import { CustomersPage } from '@/features/customers/pages/customers-page';
import { ExchangeRatePage } from '@/features/exchange-rates/pages/exchange-rate-page';
import { SettingsLayout } from '@/features/units/pages/settings-layout';
import { UnitsPage } from '@/features/units/pages/units-page';
import { UsersPage } from '@/features/users/pages/users-page';
import { DebtInvoicesPage, DebtorsPage, DebtsLayout, PaymentsPage } from '@/features/debts/pages/debts-page';
import { InvoiceDetailsPage } from '@/features/invoices/pages/invoice-details-page';
import { InvoicesPage } from '@/features/invoices/pages/invoices-page';
import { OverviewPage } from '@/features/overview/pages/overview-page';
import { ProductDetailsPage } from '@/features/products/pages/product-details-page';
import { EditProductPage, NewProductPage } from '@/features/products/pages/product-form-page';
import { ProductsPage } from '@/features/products/pages/products-page';
import { NewPurchasePage } from '@/features/purchases/pages/new-purchase-page';
import { PurchaseDetailsPage } from '@/features/purchases/pages/purchase-details-page';
import { PurchasesPage } from '@/features/purchases/pages/purchases-page';
import { ProductStockPage } from '@/features/stock/pages/product-stock-page';
import { StockImportPage } from '@/features/stock/pages/stock-import-page';
import { StockPage } from '@/features/stock/pages/stock-page';
import { AppShell } from './layout/app-shell';
import { visibleNavItems } from './layout/nav-items';
import { NotFoundPage } from './not-found-page';
import {
  CategoriesReportPage,
  CustomersReportPage,
  ProductsReportPage,
  SalesReportPage,
  SellersReportPage,
} from '@/features/reports/pages/period-reports';
import { ReportsLayout } from '@/features/reports/pages/reports-layout';
import { DebtsReportPage, InventoryReportPage } from '@/features/reports/pages/state-reports';
import { StubPage } from './stub-page';

/** One route per sidebar item (stubs until each phase lands), plus not-found. */
const built: Record<string, RouteObject> = {
  '/': { index: true, element: <OverviewPage /> },
  '/products': {
    path: 'products',
    children: [
      { index: true, element: <ProductsPage /> },
      { path: 'new', element: <NewProductPage /> },
      { path: ':id', element: <ProductDetailsPage /> },
      { path: ':id/edit', element: <EditProductPage /> },
    ],
  },
  '/categories': { path: 'categories', element: <CategoriesPage /> },
  '/stock': {
    path: 'stock',
    children: [
      { index: true, element: <StockPage /> },
      { path: 'import', element: <StockImportPage /> },
      { path: ':id', element: <ProductStockPage /> },
      { path: 'purchases', element: <PurchasesPage /> },
      { path: 'purchases/new', element: <NewPurchasePage /> },
      { path: 'purchases/:id', element: <PurchaseDetailsPage /> },
    ],
  },
  '/invoices': {
    path: 'invoices',
    children: [
      { index: true, element: <InvoicesPage /> },
      { path: ':id', element: <InvoiceDetailsPage /> },
    ],
  },
  '/customers': {
    path: 'customers',
    children: [
      { index: true, element: <CustomersPage /> },
      { path: ':id', element: <CustomerDetailsPage /> },
    ],
  },
  '/debts': {
    path: 'debts',
    element: <DebtsLayout />,
    children: [
      { index: true, element: <DebtorsPage /> },
      { path: 'invoices', element: <DebtInvoicesPage /> },
      { path: 'payments', element: <PaymentsPage /> },
    ],
  },
  '/reports': {
    path: 'reports',
    element: <ReportsLayout />,
    children: [
      { index: true, element: <SalesReportPage /> },
      { path: 'sellers', element: <SellersReportPage /> },
      { path: 'customers', element: <CustomersReportPage /> },
      { path: 'categories', element: <CategoriesReportPage /> },
      { path: 'products', element: <ProductsReportPage /> },
      { path: 'inventory', element: <InventoryReportPage /> },
      { path: 'debts', element: <DebtsReportPage /> },
    ],
  },
  '/users': { path: 'users', element: <UsersPage /> },
  '/settings': {
    path: 'settings',
    element: <SettingsLayout />,
    children: [
      { index: true, element: <Navigate to="/settings/units" replace /> },
      { path: 'units', element: <UnitsPage /> },
    ],
  },
};

const pageRoutes = (): RouteObject[] => [
  // A fake-only section (e.g. Settings → units) has no route while its capability is off.
  ...visibleNavItems().map(
    (item): RouteObject =>
      built[item.path] ?? { path: item.path.slice(1), element: <StubPage title={item.label} /> },
  ),
  // Not in the sidebar (its order is fixed): opened from the overview "سعر الدولار" card.
  { path: 'exchange-rates', element: <ExchangeRatePage /> },
  { path: '*', element: <NotFoundPage /> },
];

/** The app's routes (the dev gallery is added in router.tsx). */
export function appRoutes(): RouteObject[] {
  return [
    { path: '/login', element: <LoginPage /> },
    // Every page except /login (and the dev gallery) sits behind the super-admin gate.
    { element: <AuthGate />, children: [{ element: <AppShell />, children: pageRoutes() }] },
  ];
}
