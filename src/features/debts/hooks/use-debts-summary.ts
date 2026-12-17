import { useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import { debtsKeys } from './keys';

/** Debts summary; refreshed every 5 minutes so the sidebar badge stays current. */
export function useDebtsSummary() {
  return useQuery({
    queryKey: debtsKeys.summary,
    queryFn: ({ signal }) => repos.debts.summary(signal),
    refetchInterval: 5 * 60_000,
  });
}
