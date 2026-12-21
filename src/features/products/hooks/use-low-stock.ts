import { useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import { productKeys } from './keys';

export function useLowStock(limit: number) {
  return useQuery({
    queryKey: productKeys.lowStock(limit),
    queryFn: ({ signal }) => repos.products.lowStock(limit, signal),
  });
}
