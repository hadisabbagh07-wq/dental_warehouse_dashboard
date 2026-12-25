/** The only place report paths are written (docs/api_contract.md §8). */
export const reportEndpoints = {
  dashboard: '/reports/dashboard',
  salesSeries: '/reports/sales-series',
  topProducts: '/reports/top-products',
  sellers: '/reports/sellers',
  priceEdits: '/reports/price-edits',
  customers: '/reports/customers',
  categories: '/reports/categories',
  stagnantProducts: '/reports/stagnant-products',
} as const;
