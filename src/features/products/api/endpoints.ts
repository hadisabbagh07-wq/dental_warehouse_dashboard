/** The only place product paths are written (docs/api_contract.md §4). */
export const productEndpoints = {
  list: '/products',
  create: '/products',
  one: (id: number) => `/products/${String(id)}`,
  byCode: (code: string) => `/products/barcode/${encodeURIComponent(code)}`,
} as const;
