import type {
  DebtInvoiceFilters,
  DebtInvoices,
  DebtorsPage,
  DebtsPage,
  DebtsSummary,
  PayInvoiceRequest,
  Payment,
  PaymentFilters,
  PaymentPage,
} from '../api/schemas';

export interface DebtsRepo {
  /** Totals and counts of open debts (sidebar badge, Debts page header). */
  summary(signal?: AbortSignal): Promise<DebtsSummary>;
  /** First page of debtors, largest debt first ("أكبر المدينين"). */
  topDebtors(limit: number, signal?: AbortSignal): Promise<DebtorsPage>;
  /** `GET /debts`: summary plus debtors by customer, largest first. */
  debtors(page: number, signal?: AbortSignal): Promise<DebtsPage>;
  /** `GET /reports/debts`: invoices that still have something due. */
  invoices(filters: DebtInvoiceFilters, signal?: AbortSignal): Promise<DebtInvoices>;
  /** `GET /payments`. */
  payments(filters: PaymentFilters, signal?: AbortSignal): Promise<PaymentPage>;
  payInvoice(invoiceId: number, request: PayInvoiceRequest): Promise<{ data: Payment; message: string }>;
  voidPayment(paymentId: number, reason: string): Promise<{ data: Payment; message: string }>;
}
