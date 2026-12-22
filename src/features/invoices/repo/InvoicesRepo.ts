import type { WithMessage } from '@/core/api';
import type {
  AddItemRequest,
  CustomerOption,
  Invoice,
  InvoiceFilters,
  InvoicePage,
  InvoiceReturn,
  PaymentStatusRequest,
  PricesRequest,
  QuantityRequest,
  Seller,
  UpdateInvoiceRequest,
} from '../api/schemas';

/** Invoices for the super admin. Every write is never retried and returns the whole `Invoice`. */
export interface InvoicesRepo {
  list(filters: InvoiceFilters, signal?: AbortSignal): Promise<InvoicePage>;
  get(id: number, signal?: AbortSignal): Promise<Invoice>;
  returns(id: number, signal?: AbortSignal): Promise<InvoiceReturn[]>;
  sellers(signal?: AbortSignal): Promise<Seller[]>;
  customers(search: string, signal?: AbortSignal): Promise<CustomerOption[]>;
  /** `POST /invoices/{id}/cancel` with the required reason (BF-33). */
  cancel(id: number, reason: string): Promise<WithMessage<Invoice>>;
  /** `POST /payments/{id}/void` (super admin). */
  voidPayment(paymentId: number, reason: string): Promise<WithMessage<unknown>>;
  setPaymentStatus(id: number, request: PaymentStatusRequest): Promise<WithMessage<Invoice>>;
  addItem(id: number, request: AddItemRequest): Promise<WithMessage<Invoice>>;
  setQuantity(id: number, item: number, request: QuantityRequest): Promise<WithMessage<Invoice>>;
  /** [fake-only] handoff "Also open". */
  removeItem(id: number, item: number, reason: string): Promise<WithMessage<Invoice>>;
  setPrices(id: number, request: PricesRequest): Promise<WithMessage<Invoice>>;
  update(id: number, request: UpdateInvoiceRequest): Promise<WithMessage<Invoice>>;
}
