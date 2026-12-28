import type { ProductFilters } from '../api/schemas';

export const productKeys = {
  all: ['products'] as const,
  lowStock: (limit: number) => ['products', 'low-stock', limit] as const,
  list: (filters: ProductFilters) => ['products', 'list', filters] as const,
  /** Counts ignore the page and the chosen reason, so changing them does not refetch. */
  needsCounts: (filters: ProductFilters) =>
    ['products', 'needs-counts', { ...filters, page: 1, needs: '' }] as const,
  detail: (id: number) => ['products', 'detail', id] as const,
  search: (text: string) => ['products', 'search', text] as const,
  byCode: (code: string) => ['products', 'code', code] as const,
};
