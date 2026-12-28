/** The only place product paths are written (docs/api_contract.md §4). */
export const productEndpoints = {
  list: '/products',
  create: '/products',
  one: (id: number) => `/products/${String(id)}`,
  bulk: '/products/bulk',
  needsCompletionCounts: '/products/needs-completion/counts',
  images: (id: number) => `/products/${String(id)}/images`,
  image: (id: number, imageId: number) => `/products/${String(id)}/images/${String(imageId)}`,
  byCode: (code: string) => `/products/barcode/${encodeURIComponent(code)}`,
} as const;
