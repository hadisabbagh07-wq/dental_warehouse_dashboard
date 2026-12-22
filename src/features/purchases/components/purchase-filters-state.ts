import { useSearchParams } from 'react-router';
import type { PurchaseFilters } from '../api/schemas';

const STATUSES = ['all', 'final', 'cancelled'] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Filters live in the URL: supplier, from, to, status, page. */
export function parsePurchaseFilters(params: URLSearchParams): PurchaseFilters {
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    supplier: params.get('supplier') ?? '',
    from: DATE.test(from) ? from : '',
    to: DATE.test(to) ? to : '',
    status: STATUSES.find((status) => status === params.get('status')) ?? 'all',
  };
}

function toSearchParams(filters: PurchaseFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.supplier !== '') params.set('supplier', filters.supplier);
  if (filters.from !== '') params.set('from', filters.from);
  if (filters.to !== '') params.set('to', filters.to);
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export const hasPurchaseFilters = (f: PurchaseFilters) =>
  f.supplier !== '' || f.from !== '' || f.to !== '' || f.status !== 'all';

export function usePurchaseFilters() {
  const [params, setParams] = useSearchParams();
  const filters = parsePurchaseFilters(params);
  /** A filter change goes back to page 1; built from the latest URL so quick changes add up. */
  const update = (changes: Partial<PurchaseFilters>) => {
    setParams(
      (current) => {
        const next = { ...parsePurchaseFilters(current), ...changes };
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
