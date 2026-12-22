import { env } from './env';

/**
 * Features the real API doesn't support yet. They are shown only on the fake API, so the
 * dashboard never offers a filter that the server would silently ignore (Saleh, 2026-12-22).
 * Each one names its Backend follow-up; switch it on when the backend ships it.
 * Mutable only so tests can cover both states.
 */
export const capabilities = {
  /** `GET /products?is_active=` — BF-11. */
  productStatusFilter: env.useFakeData,
  /** `GET /invoices?from=&to=&payment_status=` — BF-04. */
  invoiceDateAndPaymentFilters: env.useFakeData,
  /** `DELETE /invoices/{id}/items/{item}` — handoff "Also open". */
  removeInvoiceLine: env.useFakeData,
  /** Customer `type` (field, column, `?type=` filter) instead of v12 `price_tier` — handoff [10]. */
  customerType: env.useFakeData,
  /** `GET /customers?has_debt=1|0` and `debt` on each list row — BF-37. */
  customerDebt: env.useFakeData,
  /** `POST /users/{id}/password` (the super admin sets a user's password) — BF-20. */
  resetUserPassword: env.useFakeData,
  /** `GET /reports/sales-series?group=week|month` on the reports page — BF-07. */
  salesSeriesGroups: env.useFakeData,
  /** `GET /reports/categories` (sales per main category) — BF-41. */
  categoryReport: env.useFakeData,
};
