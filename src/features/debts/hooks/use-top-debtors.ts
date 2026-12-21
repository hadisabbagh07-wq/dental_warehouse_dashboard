import { useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import { debtsKeys } from './keys';

/** "أكبر المدينين": the first page of `GET /reports/debtors`. */
export function useTopDebtors(limit: number) {
  return useQuery({
    queryKey: debtsKeys.topDebtors(limit),
    queryFn: ({ signal }) => repos.debts.topDebtors(limit, signal),
  });
}
