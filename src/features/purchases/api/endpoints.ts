/** The only place purchase paths are written (docs/api_contract.md §5). */
export const purchaseEndpoints = {
  list: '/purchases',
  create: '/purchases',
  one: (id: number) => `/purchases/${String(id)}`,
  cancel: (id: number) => `/purchases/${String(id)}/cancel`,
} as const;
