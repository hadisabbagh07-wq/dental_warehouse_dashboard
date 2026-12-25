import type { DebtInvoiceFilters, PaymentFilters } from '../api/schemas';

export const debtsKeys = {
  all: ['debts'] as const,
  summary: ['debts', 'summary'] as const,
  aging: ['debts', 'aging'] as const,
  topDebtors: (limit: number) => ['debts', 'top-debtors', limit] as const,
  debtors: (page: number) => ['debts', 'debtors', page] as const,
  invoices: (filters: DebtInvoiceFilters) => ['debts', 'invoices', filters] as const,
  payments: (filters: PaymentFilters) => ['debts', 'payments', filters] as const,
};
