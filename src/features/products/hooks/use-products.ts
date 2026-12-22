import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { ProductFilters } from '../api/schemas';
import { productKeys } from './keys';

/** Products page; the previous page stays on screen while the next one loads. */
export function useProducts(filters: ProductFilters) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: ({ signal }) => repos.products.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}
