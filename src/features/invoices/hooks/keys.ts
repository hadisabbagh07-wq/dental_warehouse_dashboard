import type { InvoiceFilters } from '../api/schemas';

export const invoiceKeys = {
  all: ['invoices'] as const,
  list: (filters: InvoiceFilters) => ['invoices', 'list', filters] as const,
  detail: (id: number) => ['invoices', 'detail', id] as const,
  returns: (id: number) => ['invoices', 'returns', id] as const,
  sellers: ['invoices', 'sellers'] as const,
  customers: (search: string) => ['invoices', 'customers', search] as const,
};
