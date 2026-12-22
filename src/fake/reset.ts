import { categoriesDb } from './db/categories';
import { exchangeRatesDb } from './db/exchange-rates';
import { invoicesDb } from './db/invoices';
import { productsDb } from './db/products';
import { purchasesDb } from './db/purchases';
import { stockMovementsDb } from './db/stock-movements';
import { authDb } from './db/users';

/** Resets every fake table (between tests). */
export function resetFakeDb(): void {
  authDb.reset();
  categoriesDb.reset();
  exchangeRatesDb.reset();
  productsDb.reset();
  purchasesDb.reset();
  stockMovementsDb.reset();
  invoicesDb.reset();
}
