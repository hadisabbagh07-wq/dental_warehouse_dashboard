/**
 * Endpoints and fields served only by the fake API until the backend ships them.
 * Each id matches a row in docs/api_contract.md → "Backend follow-ups".
 * Filled in as slices land.
 */
export const FAKE_ONLY_FOLLOW_UPS: readonly string[] = [
  'BF-07', // GET /reports/sales-series?group=week|month (overview chart toggle)
  'BF-21', // GET /reports/stagnant-products (overview "منتجات راكدة")
];
