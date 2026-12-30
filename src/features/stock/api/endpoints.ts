/** The only place stock paths are written (docs/api_contract.md §4 and §9). */
export const stockEndpoints = {
  movements: '/stock-movements',
  adjust: (productId: number) => `/products/${String(productId)}/stock`,
  inventory: '/reports/inventory',
  /** `POST /products/import?type=stock` (v14). */
  import: '/products/import',
  /** `GET /products/export` (v16): an .xlsx file. */
  export: '/products/export',
} as const;
