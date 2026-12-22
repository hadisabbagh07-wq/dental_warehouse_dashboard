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
import { usersHandlers } from './users';

/**
 * MSW handlers, one file per feature (added slice by slice). Paths must match docs/api_contract.md
 * (checked by scripts/check-endpoints.mjs).
 */
export const handlers: HttpHandler[] = [
  ...authHandlers,
  ...categoriesHandlers,
  ...customersHandlers,
  ...debtsHandlers,
  ...exchangeRatesHandlers,
  ...invoicesHandlers,
  ...productsHandlers,
  ...purchasesHandlers,
  ...reportsHandlers,
  ...stockHandlers,
  ...usersHandlers,
];
