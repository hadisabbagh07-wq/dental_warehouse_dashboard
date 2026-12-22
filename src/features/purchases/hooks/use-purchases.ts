import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { PurchaseFilters, PurchaseRequest } from '../api/schemas';
import { purchaseKeys } from './keys';

export function usePurchases(filters: PurchaseFilters) {
  return useQuery({
    queryKey: purchaseKeys.list(filters),
    queryFn: ({ signal }) => repos.purchases.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePurchase(id: number) {
  return useQuery({
    queryKey: purchaseKeys.detail(id),
    queryFn: ({ signal }) => repos.purchases.get(id, signal),
    enabled: Number.isSafeInteger(id) && id > 0,
  });
}

/** Purchases change stock, costs and prices: refetch those views after a write. */
function useInvalidateAfterPurchase() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => ['purchases', 'products', 'stock', 'reports'].includes(String(query.queryKey[0])),
    });
}

export function useCreatePurchase() {
  const invalidate = useInvalidateAfterPurchase();
  return useMutation({
    mutationFn: (request: PurchaseRequest) => repos.purchases.create(request),
    onSuccess: () => invalidate(),
  });
}

export function useCancelPurchase(id: number) {
  const invalidate = useInvalidateAfterPurchase();
  return useMutation({
    mutationFn: () => repos.purchases.cancel(id),
    onSuccess: () => invalidate(),
  });
}
