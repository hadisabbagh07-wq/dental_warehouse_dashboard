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
  /**
   * "بحاجة لإكمال": `GET /products?needs_completion=1&reason=` and
   * `GET /products/needs-completion/counts` — BF-44, in v15. On when Railway serves v15
   * (27 Dec: the counts path answered 404 there).
   */
  needsCompletion: onFake,
  /** "كل الديون": `payment_status=unpaid,partial` with `status=final` — BF-46, in v15. On with v15. */
  allDebtsFilter: onFake,
  /** `GET /products?is_active=` — BF-11. */
  productStatusFilter: onFake,
  /** `DELETE /invoices/{id}/items/{item}` — handoff "Also open". */
  removeInvoiceLine: onFake,
  /** `GET /customers?has_debt=1|0` and `debt` on each list row — BF-37. */
  customerDebt: onFake,
  /** `POST /users/{id}/password` (the super admin sets a user's password) — BF-20. */
  resetUserPassword: onFake,
  /**
   * Units of measure (packaging), v15 §7: `/units`, `Product.units` / `stock_breakdown`, invoice
   * line `unit_name`. Built to v15; hidden on the real API until Railway serves it (27 Dec: `/units`
   * answers 404 there). Turn on when it does.
   */
  units: onFake,
};
