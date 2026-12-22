/**
 * Endpoints and fields served only by the fake API until the backend ships them.
 * Each id matches a row in docs/api_contract.md → "Backend follow-ups".
 * Filled in as slices land.
 */
export const FAKE_ONLY_FOLLOW_UPS: readonly string[] = [
  'BF-04', // GET /invoices?from=&to=&payment_status= (invoices page filters)
  'BF-05', // /reports/sellers share_percent (overview workers table)
  'BF-06', // /reports/sellers price_edits_count (overview workers table)
  'BF-07', // GET /reports/sales-series?group=week|month (overview chart toggle)
  'BF-09', // /reports/dashboard exchange_rate.change (overview rate history)
  'BF-11', // GET /products?is_active=1|0 (products page status filter)
  'BF-14', // POST /products/{id} multipart with _method=PUT (product form: change the image)
  'BF-16', // /reports/debtors customer.type + type_label (handoff [10]; overview biggest debtors)
  'BF-21', // GET /reports/stagnant-products (overview "منتجات راكدة")
  'BF-22', // /debts summary.aging (overview debts card, debts page)
  'BF-37', // GET /customers?has_debt= and debt on list rows (customers page)
  'BF-20', // POST /users/{id}/password (users page "تغيير كلمة المرور")
  'BF-41', // GET /reports/categories (reports page "الفئات")
];
