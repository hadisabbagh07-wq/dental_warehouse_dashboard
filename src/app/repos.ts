import { HttpAuthRepo } from '@/features/auth/repo/HttpAuthRepo';
import { HttpCategoriesRepo } from '@/features/categories/repo/HttpCategoriesRepo';
import { HttpCustomersRepo } from '@/features/customers/repo/HttpCustomersRepo';
import { HttpDebtsRepo } from '@/features/debts/repo/HttpDebtsRepo';
import { HttpExchangeRatesRepo } from '@/features/exchange-rates/repo/HttpExchangeRatesRepo';
import { HttpInvoicesRepo } from '@/features/invoices/repo/HttpInvoicesRepo';
import { HttpProductsRepo } from '@/features/products/repo/HttpProductsRepo';
import { HttpPurchasesRepo } from '@/features/purchases/repo/HttpPurchasesRepo';
import { HttpReportsRepo } from '@/features/reports/repo/HttpReportsRepo';
import { HttpStockRepo } from '@/features/stock/repo/HttpStockRepo';
import { HttpUnitsRepo } from '@/features/units/repo/HttpUnitsRepo';
import { HttpUsersRepo } from '@/features/users/repo/HttpUsersRepo';
import { apiClient } from './api';

/**
 * Repositories used by feature hooks. With `VITE_USE_FAKE_DATA=true` the same Http repos are
 * answered by MSW (ADR-0004), so there is one code path.
 */
export const repos = {
  auth: new HttpAuthRepo(apiClient),
  categories: new HttpCategoriesRepo(apiClient),
  customers: new HttpCustomersRepo(apiClient),
  debts: new HttpDebtsRepo(apiClient),
  exchangeRates: new HttpExchangeRatesRepo(apiClient),
  invoices: new HttpInvoicesRepo(apiClient),
  products: new HttpProductsRepo(apiClient),
  purchases: new HttpPurchasesRepo(apiClient),
  reports: new HttpReportsRepo(apiClient),
  stock: new HttpStockRepo(apiClient),
  units: new HttpUnitsRepo(apiClient),
  users: new HttpUsersRepo(apiClient),
};
