import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema, moneyPairSchema } from '@/core/money';

/** `GET /debts` → `data.summary` (docs/api_contract.md §8). */
export const debtsSummarySchema = z.object({
  debtors_count: intSchema,
  open_invoices: intSchema,
  overdue_invoices: intSchema,
  total_debt: moneyPairSchema,
  overdue_debt: moneyPairSchema,
});

/**
 * `GET /reports/debt-aging` (v14): open debt by invoice age, in four buckets the server names.
 * `share_percent` is our backend request (each bucket's share of `total.usd`), not in v14 yet:
 * the bar is drawn only when every bucket has it. The per-customer part is not read here.
 */
export const debtAgingSchema = z.object({
  as_of: z.string(),
  invoices_count: intSchema,
  total: moneyPairSchema,
  buckets: z.array(
    z.object({
      bucket: z.string(),
      label: z.string(),
      invoices_count: intSchema,
      debt: moneyPairSchema,
      share_percent: decimalSchema.optional(),
    }),
  ),
});
export type DebtAging = z.infer<typeof debtAgingSchema>;

export const debtsResponseSchema = z.object({ summary: debtsSummarySchema });

/** `GET /reports/debtors` (paged). */
export const debtorsPageSchema = z.object({
  items: z.array(
    z.object({
      customer: z.object({
        id: intSchema,
        name: z.string(),
      }),
      open_invoices: intSchema,
      remaining: moneyPairSchema,
      /** Zone-less `2026-11-16 11:15:00` today (BF-13); core/dates reads both forms. */
      oldest_invoice_at: z.string().nullable(),
    }),
  ),
  pagination: z.object({ total: intSchema }),
});

export type DebtorsPage = z.infer<typeof debtorsPageSchema>;
export type DebtsSummary = z.infer<typeof debtsSummarySchema>;

const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});
const personSchema = z.object({ id: intSchema, name: z.string() });

/** v12 `Payment` (`GET /payments`, `GET /customers/{id}/payments`, pay and void answers). */
export const paymentSchema = z.object({
  id: intSchema,
  /** Left out by `GET /customers/{id}/payments` (it is that customer). */
  customer: personSchema.nullable().optional(),
  /** Left out of the pay answers (v14 `POST /invoices/{id}/payments`, `POST /customers/{id}/payments`). */
  received_by: personSchema.nullable().optional(),
  currency: z.string(),
  /** In the payment's own currency, as typed by whoever took it. */
  amount: decimalSchema,
  value: moneyPairSchema,
  exchange_rate: decimalSchema,
  method: z.string(),
  note: z.string().nullable(),
  paid_at: z.string(),
  is_voided: z.boolean(),
  voided_at: z.string().nullable(),
  void_reason: z.string().nullable(),
  allocations: z.array(
    z.object({ invoice_id: intSchema, invoice_number: z.string(), amount_usd: decimalSchema }),
  ),
});
export const paymentPageSchema = z.object({ items: z.array(paymentSchema), pagination: paginationSchema });

/** `GET /debts` (by customer, largest first). */
export const debtorRowSchema = z.object({
  customer_id: intSchema,
  customer_name: z.string(),
  customer_phone: z.string().nullable(),
  open_invoices: intSchema,
  debt: moneyPairSchema,
  overdue_usd: decimalSchema,
  oldest_invoice_at: z.string().nullable(),
});
export const debtsPageSchema = z.object({
  summary: debtsSummarySchema,
  debtors: z.object({ items: z.array(debtorRowSchema), pagination: paginationSchema }),
});

/** `GET /reports/debts`: every final invoice that still has something due. */
export const debtInvoiceSchema = z.object({
  invoice_id: intSchema,
  invoice_number: z.string(),
  customer: z
    .object({
      id: intSchema,
      name: z.string(),
      shop_name: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
  seller: personSchema,
  payment_status: z.string(),
  payment_status_label: z.string(),
  total: moneyPairSchema,
  paid: moneyPairSchema,
  remaining: moneyPairSchema,
  summary: z.string(),
  due_date: z.string().nullable(),
  is_overdue: z.boolean(),
  finalized_at: z.string(),
});
export const debtInvoicesSchema = z.object({
  summary: z.object({
    invoices_count: intSchema,
    debtors_count: intSchema,
    total: moneyPairSchema,
    paid: moneyPairSchema,
    remaining: moneyPairSchema,
  }),
  invoices: z.object({ items: z.array(debtInvoiceSchema), pagination: paginationSchema }),
});

/**
 * "تسجيل دفعة" on one invoice: any amount up to the remaining (a debt is paid in installments;
 * only the sale itself has no partial payment, [3]). `amount` is sent exactly as typed.
 */
export const payInvoiceRequestSchema = z.object({
  amount: z.string().regex(/^\d{1,12}(\.\d{1,4})?$/),
  currency: z.enum(['usd', 'syp']),
  method: z.enum(['cash', 'card', 'bank_transfer']),
  note: z.string().optional(),
});
export const voidPaymentRequestSchema = z.object({ reason: z.string().trim().min(1) });

export interface DebtInvoiceFilters {
  page: number;
  customer: string;
  overdue: boolean;
  sort: 'remaining' | 'oldest' | 'newest';
}
export interface PaymentFilters {
  page: number;
  voided: 'all' | 'active' | 'voided';
}

export type Payment = z.infer<typeof paymentSchema>;
export type PaymentPage = z.infer<typeof paymentPageSchema>;
export type DebtorRow = z.infer<typeof debtorRowSchema>;
export type DebtsPage = z.infer<typeof debtsPageSchema>;
export type DebtInvoice = z.infer<typeof debtInvoiceSchema>;
export type DebtInvoices = z.infer<typeof debtInvoicesSchema>;
export type PayInvoiceRequest = z.infer<typeof payInvoiceRequestSchema>;
