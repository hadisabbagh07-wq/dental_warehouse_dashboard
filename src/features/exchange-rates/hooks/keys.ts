export const exchangeRateKeys = {
  all: ['exchange-rates'] as const,
  current: ['exchange-rates', 'current'] as const,
  history: (since: string) => ['exchange-rates', 'history', since] as const,
  page: (page: number) => ['exchange-rates', 'page', page] as const,
};
