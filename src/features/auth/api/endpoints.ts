/** The only place auth paths are written (checked against docs/api_contract.md). */
export const authEndpoints = {
  login: '/auth/login',
  me: '/auth/me',
  logout: '/auth/logout',
} as const;
