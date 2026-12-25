import { useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import { debtsKeys } from './keys';

/** Open debt by invoice age (`GET /reports/debt-aging`), as the server buckets it. */
export function useDebtAging() {
  return useQuery({
    queryKey: debtsKeys.aging,
    queryFn: ({ signal }) => repos.debts.aging(signal),
  });
}
