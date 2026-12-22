import { categoriesDb } from './db/categories';
import { exchangeRatesDb } from './db/exchange-rates';
import { productsDb } from './db/products';
import { authDb } from './db/users';

/** Resets every fake table (between tests). */
export function resetFakeDb(): void {
  authDb.reset();
  categoriesDb.reset();
  exchangeRatesDb.reset();
  productsDb.reset();
}
