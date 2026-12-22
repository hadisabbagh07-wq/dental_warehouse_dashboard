import type { PurchaseFilters } from '../api/schemas';

export const purchaseKeys = {
  all: ['purchases'] as const,
  list: (filters: PurchaseFilters) => ['purchases', 'list', filters] as const,
  detail: (id: number) => ['purchases', 'detail', id] as const,
};
