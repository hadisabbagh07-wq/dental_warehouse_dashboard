import { env } from './env';

/**
 * sessionStorage key that makes the fake API behave like the real one today (every flag below
 * off), to see and test the "not available yet" states without a server. Read only on fake data.
 */
export const SIMULATE_REAL_API_KEY = 'dw:simulate-real-api';

function fakeOnly(): boolean {
  if (!env.useFakeData) return false;
  try {
    return globalThis.sessionStorage.getItem(SIMULATE_REAL_API_KEY) !== '1';
  } catch {
    return true;
  }
}

const onFake = fakeOnly();

/**
 * Features the real API doesn't support yet. They are shown only on the fake API, so the
 * dashboard never offers a filter that the server would silently ignore (Saleh, 2026-12-22).
 * On the real API each one is hidden or says "غير متاح بعد من الخادم", never a broken page.
 * Each one names its Backend follow-up; switch it on when the backend ships it.
 * Mutable only so tests can cover both states.
 */
export const capabilities = {
  /** `GET /products?is_active=` — BF-11. */
  productStatusFilter: onFake,
  /** Change a product's image (`POST /products/{id}` multipart + `_method=PUT`) — BF-14. */
  productImageChange: onFake,
  /** `GET /invoices?from=&to=&payment_status=` — BF-04. */
  invoiceDateAndPaymentFilters: onFake,
  /** `DELETE /invoices/{id}/items/{item}` — handoff "Also open". */
  removeInvoiceLine: onFake,
  /** `GET /customers?has_debt=1|0` and `debt` on each list row — BF-37. */
  customerDebt: onFake,
  /** `POST /users/{id}/password` (the super admin sets a user's password) — BF-20. */
  resetUserPassword: onFake,
  /** `GET /reports/sales-series?group=week|month` (weekly / monthly totals) — BF-07. */
  salesSeriesGroups: onFake,
  /** `share_percent` and `price_edits_count` on `/reports/sellers` — BF-05, BF-06. */
  sellerShareAndEdits: onFake,
  /** `GET /reports/stagnant-products` ("منتجات راكدة") — BF-21. */
  stagnantProducts: onFake,
  /** `exchange_rate.change` on `/reports/dashboard` ("+600 خلال 30 يوماً") — BF-09. */
  rateChange: onFake,
  /** `aging` on `GET /debts` (debt by age) — BF-22. */
  debtAging: onFake,
  /** `GET /reports/categories` (sales per main category) — BF-41. */
  categoryReport: onFake,
};
