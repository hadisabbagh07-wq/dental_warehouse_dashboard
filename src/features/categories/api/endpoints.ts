/** The only place category paths are written (docs/api_contract.md §3). */
export const categoryEndpoints = {
  list: '/categories',
  create: '/categories',
  one: (id: number) => `/categories/${String(id)}`,
} as const;
