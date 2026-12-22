import type { PaymentPage } from '@/features/debts/api/schemas';
import type { Account, Customer, CustomerFilters, CustomerPage, CustomerRequest } from '../api/schemas';

export interface CustomersRepo {
  list(filters: CustomerFilters, signal?: AbortSignal): Promise<CustomerPage>;
  get(id: number, signal?: AbortSignal): Promise<Customer>;
  create(request: CustomerRequest): Promise<{ data: Customer; message: string }>;
  update(id: number, request: CustomerRequest): Promise<{ data: Customer; message: string }>;
  remove(id: number): Promise<{ message: string }>;
  account(id: number, signal?: AbortSignal): Promise<Account>;
  payments(id: number, page: number, signal?: AbortSignal): Promise<PaymentPage>;
}
