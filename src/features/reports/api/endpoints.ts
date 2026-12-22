/** The only place report paths are written (docs/api_contract.md §8). */
export const reportEndpoints = {
  dashboard: '/reports/dashboard',
  salesSeries: '/reports/sales-series',
  topProducts: '/reports/top-products',
  sellers: '/reports/sellers',
  customers: '/reports/customers',
  /** Fake-only until BF-41. */
  categories: '/reports/categories',
  /** Fake-only until BF-21. */
  stagnantProducts: '/reports/stagnant-products',
} as const;
