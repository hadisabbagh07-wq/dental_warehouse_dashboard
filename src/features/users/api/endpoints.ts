/** The only place user paths are written (docs/api_contract.md §10). */
export const userEndpoints = {
  list: '/users',
  one: (id: number) => `/users/${String(id)}`,
  /** v14 `PUT` (BF-20 done). */
  password: (id: number) => `/users/${String(id)}/password`,
} as const;
