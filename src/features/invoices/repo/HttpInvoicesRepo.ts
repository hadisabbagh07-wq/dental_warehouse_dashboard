import { capabilities } from '@/app/capabilities';
import type { ApiClient } from '@/core/api';
import { invoiceEndpoints as paths } from '../api/endpoints';
import {
  type AddItemRequest,
  addItemRequestSchema,
  cancelRequestSchema,
  customerPageSchema,
  type InvoiceFilters,
  invoicePageSchema,
  invoiceReturnsSchema,
  invoiceSchema,
  type PaymentStatusRequest,
  paymentStatusRequestSchema,
  type PricesRequest,
  pricesRequestSchema,
  type QuantityRequest,
  quantityRequestSchema,
  removeItemRequestSchema,
  sellerPageSchema,
  type UpdateInvoiceRequest,
  updateInvoiceRequestSchema,
  voidedPaymentSchema,
  voidPaymentRequestSchema,
} from '../api/schemas';
import type { InvoicesRepo } from './InvoicesRepo';

export const INVOICES_PER_PAGE = 15;

/**
 * Query params of `GET /invoices`; empty filters are left out. Date range and payment status are
 * sent only where the server supports them (BF-04), so it never silently ignores a filter.
 */
export function invoiceListParams(filters: InvoiceFilters) {
  const extra = capabilities.invoiceDateAndPaymentFilters;
  return {
    page: filters.page,
    per_page: INVOICES_PER_PAGE,
    ...(filters.number === '' ? {} : { search: filters.number }),
    ...(filters.customer === '' ? {} : { customer_name: filters.customer }),
    ...(filters.seller === '' ? {} : { seller_id: filters.seller }),
    ...(filters.status === 'all' ? {} : { status: filters.status }),
    ...(extra && filters.from !== '' ? { from: filters.from } : {}),
    ...(extra && filters.to !== '' ? { to: filters.to } : {}),
    ...(extra && filters.payment !== 'all' ? { payment_status: filters.payment } : {}),
  };
}

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

export class HttpInvoicesRepo implements InvoicesRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  list(filters: InvoiceFilters, signal?: AbortSignal) {
    return this.#client.get(paths.list, {
      schema: invoicePageSchema,
      params: invoiceListParams(filters),
      ...withSignal(signal),
    });
  }

  get(id: number, signal?: AbortSignal) {
    return this.#client.get(paths.one(id), { schema: invoiceSchema, ...withSignal(signal) });
  }

  returns(id: number, signal?: AbortSignal) {
    return this.#client.get(paths.returns(id), { schema: invoiceReturnsSchema, ...withSignal(signal) });
  }

  async sellers(signal?: AbortSignal) {
    const page = await this.#client.get(paths.users, {
      schema: sellerPageSchema,
      params: { per_page: 100 },
      ...withSignal(signal),
    });
    return page.items;
  }

  async customers(search: string, signal?: AbortSignal) {
    const page = await this.#client.get(paths.customers, {
      schema: customerPageSchema,
      params: { search, per_page: 10 },
      ...withSignal(signal),
    });
    return page.items;
  }

  cancel(id: number, reason: string) {
    return this.#client.postWithMessage(paths.cancel(id), {
      schema: invoiceSchema,
      body: cancelRequestSchema.parse({ reason }),
    });
  }

  voidPayment(paymentId: number, reason: string) {
    return this.#client.postWithMessage(paths.voidPayment(paymentId), {
      schema: voidedPaymentSchema,
      body: voidPaymentRequestSchema.parse({ reason }),
    });
  }

  setPaymentStatus(id: number, request: PaymentStatusRequest) {
    return this.#client.patchWithMessage(paths.paymentStatus(id), {
      schema: invoiceSchema,
      body: paymentStatusRequestSchema.parse(request),
    });
  }

  addItem(id: number, request: AddItemRequest) {
    return this.#client.postWithMessage(paths.items(id), {
      schema: invoiceSchema,
      body: addItemRequestSchema.parse(request),
    });
  }

  setQuantity(id: number, item: number, request: QuantityRequest) {
    return this.#client.patchWithMessage(paths.item(id, item), {
      schema: invoiceSchema,
      body: quantityRequestSchema.parse(request),
    });
  }

  removeItem(id: number, item: number, reason: string) {
    return this.#client.deleteWithMessage(paths.item(id, item), {
      schema: invoiceSchema,
      body: removeItemRequestSchema.parse({ reason }),
    });
  }

  setPrices(id: number, request: PricesRequest) {
    return this.#client.putWithMessage(paths.prices(id), {
      schema: invoiceSchema,
      body: pricesRequestSchema.parse(request),
    });
  }

  update(id: number, request: UpdateInvoiceRequest) {
    return this.#client.patchWithMessage(paths.update(id), {
      schema: invoiceSchema,
      body: updateInvoiceRequestSchema.parse(request),
    });
  }
}
