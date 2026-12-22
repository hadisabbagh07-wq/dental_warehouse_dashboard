import { useSearchParams } from 'react-router';
import { capabilities } from '@/app/capabilities';
import type { CustomerFilters } from '../api/schemas';

const DEBTS = ['all', 'with', 'without'] as const;

/** Filters live in the URL. Debt (BF-37) only where the server has it. */
export function parseCustomerFilters(params: URLSearchParams): CustomerFilters {
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    search: params.get('search') ?? '',
    debt: capabilities.customerDebt ? (DEBTS.find((debt) => debt === params.get('debt')) ?? 'all') : 'all',
  };
}

function toSearchParams(filters: CustomerFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search !== '') params.set('search', filters.search);
  if (filters.debt !== 'all') params.set('debt', filters.debt);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export const hasCustomerFilters = (f: CustomerFilters) => f.search !== '' || f.debt !== 'all';

export function useCustomerFilters() {
  const [params, setParams] = useSearchParams();
  const filters = parseCustomerFilters(params);
  /** A filter change goes back to page 1; built from the latest URL so quick changes add up. */
  const update = (changes: Partial<CustomerFilters>) => {
    setParams(
      (current) => {
        const next = { ...parseCustomerFilters(current), ...changes };
        if (!('page' in changes)) next.page = 1;
        return toSearchParams(next);
      },
      { replace: !('page' in changes) },
    );
  };
  const clear = () => {
    setParams(new URLSearchParams(), { replace: true });
  };
  return { filters, update, clear };
}
