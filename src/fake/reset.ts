import { exchangeRatesDb } from './db/exchange-rates';
import { authDb } from './db/users';

/** Resets every fake table (between tests). */
export function resetFakeDb(): void {
  authDb.reset();
  exchangeRatesDb.reset();
}
