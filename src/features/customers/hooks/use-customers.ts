import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { CustomerFilters, CustomerRequest } from '../api/schemas';
import { customerKeys } from './keys';

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

export function useCustomers(filters: CustomerFilters) {
  return useQuery({
    queryKey: customerKeys.list(filters),
    queryFn: ({ signal }) => repos.customers.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: number) {
  return useQuery({
    queryKey: customerKeys.detail(id),
    queryFn: ({ signal }) => repos.customers.get(id, signal),
    enabled: validId(id),
  });
}

export function useCustomerAccount(id: number) {
  return useQuery({
    queryKey: customerKeys.account(id),
    queryFn: ({ signal }) => repos.customers.account(id, signal),
    enabled: validId(id),
  });
}

export function useCustomerPayments(id: number, page: number) {
  return useQuery({
    queryKey: customerKeys.payments(id, page),
    queryFn: ({ signal }) => repos.customers.payments(id, page, signal),
    enabled: validId(id),
    placeholderData: keepPreviousData,
  });
}

/** Customer changes touch the customer lists, invoice pickers and the debts views. Never retried. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => ['customers', 'invoices', 'debts'].includes(String(query.queryKey[0])),
    });
}

export function useCreateCustomer() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (request: CustomerRequest) => repos.customers.create(request),
    onSuccess: () => void refresh(),
  });
}

export function useUpdateCustomer(id: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (request: CustomerRequest) => repos.customers.update(id, request),
    onSuccess: () => void refresh(),
  });
}

export function useDeleteCustomer() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => repos.customers.remove(id),
    onSuccess: () => void refresh(),
  });
}
