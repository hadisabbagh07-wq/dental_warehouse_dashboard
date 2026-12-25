import type { ApiClient } from '@/core/api';
import { debtsEndpoints as paths } from '../api/endpoints';
import {
  debtAgingSchema,
  type DebtInvoiceFilters,
  debtInvoicesSchema,
  debtorsPageSchema,
  debtsPageSchema,
  debtsResponseSchema,
  type PayInvoiceRequest,
  payInvoiceRequestSchema,
  type PaymentFilters,
  paymentPageSchema,
  paymentSchema,
  voidPaymentRequestSchema,
} from '../api/schemas';
import type { DebtsRepo } from './DebtsRepo';

export const DEBTS_PER_PAGE = 15;

/** Query params of `GET /reports/debts`. Unpaid and partial both count: the server says which. */
export function debtInvoiceParams(filters: DebtInvoiceFilters) {
  return {
    page: filters.page,
    per_page: DEBTS_PER_PAGE,
    sort: filters.sort,
    ...(filters.customer === '' ? {} : { customer_name: filters.customer }),
    ...(filters.overdue ? { overdue: 1 } : {}),
  };
}

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

export class HttpDebtsRepo implements DebtsRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  aging(signal?: AbortSignal) {
    return this.#client.get(paths.aging, { schema: debtAgingSchema, ...withSignal(signal) });
  }

  async summary(signal?: AbortSignal) {
    // One debtor row is enough: the summary covers every debt.
    const data = await this.#client.get(paths.list, {
      schema: debtsResponseSchema,
      params: { per_page: 1 },
      ...withSignal(signal),
    });
    return data.summary;
  }

  topDebtors(limit: number, signal?: AbortSignal) {
    return this.#client.get(paths.debtors, {
      schema: debtorsPageSchema,
      params: { per_page: limit },
      ...withSignal(signal),
    });
  }

  debtors(page: number, signal?: AbortSignal) {
    return this.#client.get(paths.list, {
      schema: debtsPageSchema,
      params: { sort: 'amount', page, per_page: DEBTS_PER_PAGE },
      ...withSignal(signal),
    });
  }

  invoices(filters: DebtInvoiceFilters, signal?: AbortSignal) {
    return this.#client.get(paths.invoices, {
      schema: debtInvoicesSchema,
      params: debtInvoiceParams(filters),
      ...withSignal(signal),
    });
  }

  payments(filters: PaymentFilters, signal?: AbortSignal) {
    return this.#client.get(paths.payments, {
      schema: paymentPageSchema,
      params: {
        page: filters.page,
        per_page: DEBTS_PER_PAGE,
        ...(filters.voided === 'all' ? {} : { voided: filters.voided === 'voided' ? 1 : 0 }),
      },
      ...withSignal(signal),
    });
  }

  payInvoice(invoiceId: number, request: PayInvoiceRequest) {
    return this.#client.postWithMessage(paths.payInvoice(invoiceId), {
      schema: paymentSchema,
      body: payInvoiceRequestSchema.parse(request),
    });
  }

  voidPayment(paymentId: number, reason: string) {
    return this.#client.postWithMessage(paths.voidPayment(paymentId), {
      schema: paymentSchema,
      body: voidPaymentRequestSchema.parse({ reason }),
    });
  }
}
