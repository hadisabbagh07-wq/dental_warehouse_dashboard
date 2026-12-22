import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type {
  AddItemRequest,
  Invoice,
  InvoiceFilters,
  PaymentStatusRequest,
  PricesRequest,
  QuantityRequest,
  UpdateInvoiceRequest,
} from '../api/schemas';
import { invoiceKeys } from './keys';

export function useInvoices(filters: InvoiceFilters) {
  return useQuery({
    queryKey: invoiceKeys.list(filters),
    queryFn: ({ signal }) => repos.invoices.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

export function useInvoice(id: number) {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: ({ signal }) => repos.invoices.get(id, signal),
    enabled: validId(id),
  });
}

export function useInvoiceReturns(id: number, enabled: boolean) {
  return useQuery({
    queryKey: invoiceKeys.returns(id),
    queryFn: ({ signal }) => repos.invoices.returns(id, signal),
    enabled: enabled && validId(id),
  });
}

export function useSellers() {
  return useQuery({
    queryKey: invoiceKeys.sellers,
    queryFn: ({ signal }) => repos.invoices.sellers(signal),
    staleTime: 5 * 60_000,
  });
}

export function useCustomerSearch(search: string) {
  return useQuery({
    queryKey: invoiceKeys.customers(search),
    queryFn: ({ signal }) => repos.invoices.customers(search, signal),
    enabled: search !== '',
    placeholderData: keepPreviousData,
  });
}

/**
 * Invoice actions change the invoice, stock, debts and reports: put the answer in the cache and
 * refetch the rest. Never retried (CLAUDE.md).
 */
function useInvoiceWrite<V>(
  id: number,
  write: (variables: V) => Promise<{ data: Invoice; message: string }>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: ({ data }) => {
      queryClient.setQueryData(invoiceKeys.detail(id), data);
      void queryClient.invalidateQueries({
        predicate: (query) =>
          ['invoices', 'products', 'stock', 'debts', 'reports'].includes(String(query.queryKey[0])) &&
          !(query.queryKey[1] === 'detail' && query.queryKey[2] === id),
      });
    },
  });
}

export const useCancelInvoice = (id: number) =>
  useInvoiceWrite(id, (reason: string) => repos.invoices.cancel(id, reason));
export const useSetPaymentStatus = (id: number) =>
  useInvoiceWrite(id, (request: PaymentStatusRequest) => repos.invoices.setPaymentStatus(id, request));
export const useAddInvoiceItem = (id: number) =>
  useInvoiceWrite(id, (request: AddItemRequest) => repos.invoices.addItem(id, request));
export const useSetLineQuantity = (id: number) =>
  useInvoiceWrite(id, ({ item, ...request }: QuantityRequest & { item: number }) =>
    repos.invoices.setQuantity(id, item, request),
  );
export const useRemoveInvoiceLine = (id: number) =>
  useInvoiceWrite(id, ({ item, reason }: { item: number; reason: string }) =>
    repos.invoices.removeItem(id, item, reason),
  );
export const useSetInvoicePrices = (id: number) =>
  useInvoiceWrite(id, (request: PricesRequest) => repos.invoices.setPrices(id, request));
export const useUpdateInvoice = (id: number) =>
  useInvoiceWrite(id, (request: UpdateInvoiceRequest) => repos.invoices.update(id, request));

/** Voids one payment after another (never in parallel, never retried); stops at the first refusal. */
export function useVoidPayments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ paymentIds, reason }: { paymentIds: readonly number[]; reason: string }) => {
      const messages: string[] = [];
      for (const paymentId of paymentIds) {
        const { message } = await repos.invoices.voidPayment(paymentId, reason);
        messages.push(message);
      }
      return messages;
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        predicate: (query) => ['invoices', 'debts', 'reports'].includes(String(query.queryKey[0])),
      }),
  });
}
