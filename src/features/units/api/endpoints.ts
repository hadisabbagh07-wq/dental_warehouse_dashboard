/** The only place unit paths are written (docs/api_contract.md §10a, v15). */
export const unitEndpoints = {
  list: '/units',
  one: (id: number) => `/units/${String(id)}`,
} as const;
