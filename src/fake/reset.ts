import { categoriesDb } from './db/categories';
import { customersDb } from './db/customers';
import { exchangeRatesDb } from './db/exchange-rates';
import { invoicesDb } from './db/invoices';
import { productsDb } from './db/products';
import { purchasesDb } from './db/purchases';
import { stockMovementsDb } from './db/stock-movements';
import { unitsDb } from './db/units';
import { authDb } from './db/users';

/** Resets every fake table (between tests). */
export function resetFakeDb(): void {
  authDb.reset();
  categoriesDb.reset();
  exchangeRatesDb.reset();
  productsDb.reset();
  purchasesDb.reset();
  stockMovementsDb.reset();
  customersDb.reset();
  invoicesDb.reset();
  unitsDb.reset();
}
