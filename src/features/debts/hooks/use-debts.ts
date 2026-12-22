import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { DebtInvoiceFilters, PayInvoiceRequest, PaymentFilters } from '../api/schemas';
import { debtsKeys } from './keys';

export function useDebtors(page: number) {
  return useQuery({
    queryKey: debtsKeys.debtors(page),
    queryFn: ({ signal }) => repos.debts.debtors(page, signal),
    placeholderData: keepPreviousData,
  });
}

export function useDebtInvoices(filters: DebtInvoiceFilters) {
  return useQuery({
    queryKey: debtsKeys.invoices(filters),
    queryFn: ({ signal }) => repos.debts.invoices(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePayments(filters: PaymentFilters) {
  return useQuery({
    queryKey: debtsKeys.payments(filters),
    queryFn: ({ signal }) => repos.debts.payments(filters, signal),
    placeholderData: keepPreviousData,
  });
}

/** A payment changes debts, invoices, customer accounts and reports. Never retried (CLAUDE.md). */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => ['debts', 'invoices', 'customers', 'reports'].includes(String(query.queryKey[0])),
    });
}

export function usePayInvoice() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ invoiceId, request }: { invoiceId: number; request: PayInvoiceRequest }) =>
      repos.debts.payInvoice(invoiceId, request),
    onSuccess: () => void refresh(),
  });
}

export function useVoidPayment() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: number; reason: string }) =>
      repos.debts.voidPayment(paymentId, reason),
    onSuccess: () => void refresh(),
  });
}
