import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { SetRateRequest } from '../api/schemas';
import { exchangeRateKeys } from './keys';

export function useCurrentRate() {
  return useQuery({
    queryKey: exchangeRateKeys.current,
    queryFn: ({ signal }) => repos.exchangeRates.current(signal),
  });
}

/** Rate history back to `since` (overview "سعر الدولار" chart). */
export function useRateHistory(since: Date) {
  return useQuery({
    queryKey: exchangeRateKeys.history(since.toISOString()),
    queryFn: ({ signal }) => repos.exchangeRates.history(since, signal),
  });
}

/** One page of the rate history table (newest first). */
export function useRatePage(page: number) {
  return useQuery({
    queryKey: exchangeRateKeys.page(page),
    queryFn: ({ signal }) => repos.exchangeRates.page(page, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * "تعديل السعر". Never retried (a POST). On success everything priced in SYP is stale on the
 * server side, so all cached server data is refetched (docs/api_contract.md §2).
 */
export function useSetRate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: SetRateRequest) => repos.exchangeRates.set(request),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    },
  });
}
