import { exchangeRatesDb } from './db/exchange-rates';
import { productsDb } from './db/products';
import { authDb } from './db/users';

/** Resets every fake table (between tests). */
export function resetFakeDb(): void {
  authDb.reset();
  exchangeRatesDb.reset();
  productsDb.reset();
}
