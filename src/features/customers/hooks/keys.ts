import type { CustomerFilters } from '../api/schemas';

export const customerKeys = {
  all: ['customers'] as const,
  list: (filters: CustomerFilters) => ['customers', 'list', filters] as const,
  detail: (id: number) => ['customers', 'detail', id] as const,
  account: (id: number) => ['customers', 'account', id] as const,
  payments: (id: number, page: number) => ['customers', 'payments', id, page] as const,
};
