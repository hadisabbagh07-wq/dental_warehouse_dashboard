/** The only place exchange-rate paths are written (docs/api_contract.md §2). */
export const exchangeRateEndpoints = {
  current: '/exchange-rates/current',
  list: '/exchange-rates',
  create: '/exchange-rates',
} as const;
