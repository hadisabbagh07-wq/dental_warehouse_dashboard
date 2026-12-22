/** The only place customer paths are written (docs/api_contract.md §6). */
export const customerEndpoints = {
  list: '/customers',
  one: (id: number) => `/customers/${String(id)}`,
  account: (id: number) => `/customers/${String(id)}/account`,
  payments: (id: number) => `/customers/${String(id)}/payments`,
} as const;
