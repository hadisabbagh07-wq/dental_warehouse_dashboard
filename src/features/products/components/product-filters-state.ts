import { useSearchParams } from 'react-router';
import { capabilities } from '@/app/capabilities';
import { NEEDS_REASONS, type ProductFilters } from '../api/schemas';

const NEEDS = ['any', ...NEEDS_REASONS] as const;

const ACTIVE = ['all', 'active', 'inactive'] as const;

/** Filters live in the URL (shareable, back button works): q, key, sub, maker, low, active, needs, page. */
export function parseProductFilters(params: URLSearchParams): ProductFilters {
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  const sub = Number.parseInt(params.get('sub') ?? '', 10);
  const active = params.get('active');
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    search: params.get('q') ?? '',
    categoryKey: params.get('key') ?? '',
    subcategoryId: Number.isSafeInteger(sub) && sub > 0 ? sub : null,
    manufacturer: params.get('maker') ?? '',
    lowStock: params.get('low') === '1',
    // Ignored (never sent) while the real API has no status filter (BF-11).
    active: capabilities.productStatusFilter ? (ACTIVE.find((value) => value === active) ?? 'all') : 'all',
    // Ignored (never sent) while the real API has no "بحاجة لإكمال" filter (BF-44).
    needs: capabilities.needsCompletion ? (NEEDS.find((value) => value === params.get('needs')) ?? '') : '',
  };
}

function toSearchParams(filters: ProductFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search !== '') params.set('q', filters.search);
  if (filters.categoryKey !== '') params.set('key', filters.categoryKey);
  if (filters.subcategoryId !== null) params.set('sub', String(filters.subcategoryId));
  if (filters.manufacturer !== '') params.set('maker', filters.manufacturer);
  if (filters.lowStock) params.set('low', '1');
  if (filters.active !== 'all') params.set('active', filters.active);
  if (filters.needs !== '') params.set('needs', filters.needs);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export const hasActiveFilters = (f: ProductFilters) =>
  f.search !== '' ||
  f.categoryKey !== '' ||
  f.subcategoryId !== null ||
  f.manufacturer !== '' ||
  f.lowStock ||
  f.active !== 'all' ||
  f.needs !== '';

export function useProductFilters() {
  const [params, setParams] = useSearchParams();
  const filters = parseProductFilters(params);
  /**
   * Any filter change goes back to page 1; changing only the page keeps the filters. Built from
   * the latest URL (not this render's), so two quick changes never undo each other.
   */
  const update = (changes: Partial<ProductFilters>) => {
    setParams(
      (current) => {
        const next = { ...parseProductFilters(current), ...changes };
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
