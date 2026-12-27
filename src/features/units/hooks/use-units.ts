import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { UnitRequest } from '../api/schemas';
import { unitKeys } from './keys';

export function useUnits(enabled = true) {
  return useQuery({
    queryKey: unitKeys.list(),
    queryFn: ({ signal }) => repos.units.list(signal),
    enabled,
  });
}

/** A unit's name shows on products and invoices, so those refetch too. Never retried. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => ['units', 'products', 'stock'].includes(String(query.queryKey[0])),
    });
}

export function useCreateUnit() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (request: UnitRequest) => repos.units.create(request),
    onSuccess: () => void refresh(),
  });
}

export function useUpdateUnit() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: Partial<UnitRequest> }) =>
      repos.units.update(id, request),
    onSuccess: () => void refresh(),
  });
}

export function useDeleteUnit() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => repos.units.remove(id),
    onSuccess: () => void refresh(),
  });
}
