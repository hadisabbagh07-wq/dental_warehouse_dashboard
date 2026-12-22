/** The only place user paths are written (docs/api_contract.md §10). */
export const userEndpoints = {
  list: '/users',
  one: (id: number) => `/users/${String(id)}`,
  /** [fake-only] BF-20. */
  password: (id: number) => `/users/${String(id)}/password`,
} as const;
