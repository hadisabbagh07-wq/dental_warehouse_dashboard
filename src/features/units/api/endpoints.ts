/** The only place unit paths are written (docs/api_contract.md "Units", proposed v15, fake-only). */
export const unitEndpoints = {
  list: '/units',
  one: (id: number) => `/units/${String(id)}`,
} as const;
