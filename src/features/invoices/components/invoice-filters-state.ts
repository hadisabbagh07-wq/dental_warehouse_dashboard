import { useSearchParams } from 'react-router';
import { capabilities } from '@/app/capabilities';
import type { InvoiceFilters } from '../api/schemas';

const STATUSES = ['all', 'final', 'replaced', 'cancelled'] as const;
const PAYMENTS = ['all', 'paid', 'unpaid', 'partial', 'debt'] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Filters live in the URL. Payment status filters by v14 `payment_status` (paid | unpaid | partial).
 * Filtering by partial is fine: D9 only forbids setting an invoice to partial.
 */
function parsePayment(value: string | null): InvoiceFilters['payment'] {
  const payment = PAYMENTS.find((p) => p === value) ?? 'all';
  // "كل الديون" needs v15 (BF-46); without it the link falls back to all invoices.
  return payment === 'debt' && !capabilities.allDebtsFilter ? 'all' : payment;
}

export function parseInvoiceFilters(params: URLSearchParams): InvoiceFilters {
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const seller = params.get('seller') ?? '';
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    number: params.get('number') ?? '',
    customer: params.get('customer') ?? '',
    seller: /^\d+$/.test(seller) ? seller : '',
    from: DATE.test(from) ? from : '',
    to: DATE.test(to) ? to : '',
    status: STATUSES.find((status) => status === params.get('status')) ?? 'all',
    payment: parsePayment(params.get('payment')),
  };
}

function toSearchParams(filters: InvoiceFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.number !== '') params.set('number', filters.number);
  if (filters.customer !== '') params.set('customer', filters.customer);
  if (filters.seller !== '') params.set('seller', filters.seller);
  if (filters.from !== '') params.set('from', filters.from);
  if (filters.to !== '') params.set('to', filters.to);
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.payment !== 'all') params.set('payment', filters.payment);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export const hasInvoiceFilters = (f: InvoiceFilters) =>
  f.number !== '' ||
  f.customer !== '' ||
  f.seller !== '' ||
  f.from !== '' ||
  f.to !== '' ||
  f.status !== 'all' ||
  f.payment !== 'all';

export function useInvoiceFilters() {
  const [params, setParams] = useSearchParams();
  const filters = parseInvoiceFilters(params);
  /** A filter change goes back to page 1; built from the latest URL so quick changes add up. */
  const update = (changes: Partial<InvoiceFilters>) => {
    setParams(
      (current) => {
        const next = { ...parseInvoiceFilters(current), ...changes };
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
