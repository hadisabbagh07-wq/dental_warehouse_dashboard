import type { ProductFilters } from '../api/schemas';

export const productKeys = {
  all: ['products'] as const,
  lowStock: (limit: number) => ['products', 'low-stock', limit] as const,
  list: (filters: ProductFilters) => ['products', 'list', filters] as const,
};
