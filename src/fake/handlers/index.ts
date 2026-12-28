import type { HttpHandler } from 'msw';
import { authHandlers } from './auth';
import { categoriesHandlers } from './categories';
import { customersHandlers } from './customers';
import { debtsHandlers } from './debts';
import { exchangeRatesHandlers } from './exchange-rates';
import { invoicesHandlers } from './invoices';
import { productsHandlers } from './products';
import { purchasesHandlers } from './purchases';
import { reportsHandlers } from './reports';
import { stockHandlers } from './stock';
import { stockImportHandlers } from './stock-import';
import { unitsHandlers } from './units';
import { usersHandlers } from './users';

/**
 * MSW handlers, one file per feature (added slice by slice). Paths must match docs/api_contract.md
 * (checked by scripts/check-endpoints.mjs).
 */
export const handlers: HttpHandler[] = [
  // First: with API = '*', `*/customers` and `*/categories` also match `/reports/customers` and
  // `/reports/categories`. Every reports path starts with /reports/, so this shadows nothing.
  ...reportsHandlers,
  ...authHandlers,
  ...categoriesHandlers,
  ...customersHandlers,
  ...debtsHandlers,
  ...exchangeRatesHandlers,
  ...invoicesHandlers,
  // `POST /products/import` before `POST /products/:id`, which would take "import" as an id.
  ...stockImportHandlers,
  ...productsHandlers,
  ...purchasesHandlers,
  ...stockHandlers,
  ...unitsHandlers,
  ...usersHandlers,
];
