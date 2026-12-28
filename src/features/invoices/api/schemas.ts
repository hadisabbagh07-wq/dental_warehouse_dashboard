import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema, moneyPairSchema } from '@/core/money';

const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});

const personSchema = z.object({ id: intSchema, name: z.string() });
const refSchema = z.object({ id: intSchema, invoice_number: z.string() });

const INVOICE_STATUSES = ['draft', 'final', 'replaced', 'cancelled'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number] | 'unknown';
const PAYMENT_STATUSES = ['paid', 'unpaid', 'partial'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number] | 'unknown';

/** Unknown values keep the server's label instead of crashing (docs/api_contract.md §0, enums). */
const oneOf = <T extends string>(values: readonly T[]) =>
  z.string().transform((value): T | 'unknown' => values.find((known) => known === value) ?? 'unknown');

/** `InvoiceSummary` (list rows): `Invoice` without items and payments (docs/api_contract.md §7). */
export const invoiceSummarySchema = z.object({
  id: intSchema,
  invoice_number: z.string(),
  status: oneOf(INVOICE_STATUSES),
  status_label: z.string(),
  exchange_rate: decimalSchema,
  customer: z
    .object({
      id: intSchema,
      name: z.string(),
      shop_name: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
  seller: personSchema,
  /** `real` (price before the increase) comes to the super admin only. */
  totals: z.object({ real: moneyPairSchema.optional(), adjusted: moneyPairSchema }),
  payment: z.object({
    status: oneOf(PAYMENT_STATUSES),
    paid: moneyPairSchema,
    due: moneyPairSchema,
    summary: z.string(),
    due_date: z.string().nullable(),
    is_overdue: z.boolean(),
  }),
  returns: z.object({ is_window_open: z.boolean(), returned: moneyPairSchema }),
  reissue: z.object({ reason: z.string().nullable(), reason_label: z.string().nullable() }),
  /** v14: same value as `payment.status`, with the server's label. */
  payment_status: oneOf(PAYMENT_STATUSES),
  payment_status_label: z.string(),
  notes: z.string().nullable(),
  /** When an open draft expires; null on final invoices (v14). */
  expires_at: z.string().nullable(),
  finalized_at: z.string().nullable(),
  created_at: z.string(),
});

export const invoiceItemSchema = z.object({
  id: intSchema,
  product_id: intSchema,
  product_name: z.string(),
  quantity: intSchema,
  returned_quantity: intSchema,
  returnable_quantity: intSchema,
  real_unit_price: moneyPairSchema.optional(),
  real_line_total: moneyPairSchema.optional(),
  adjusted_unit_price: moneyPairSchema,
  adjusted_line_total: moneyPairSchema,
  /** The tier the seller picked on this line (v14). */
  price_tier: z.string().nullable(),
  /** The product's main category key at sale time; null for a main category without a key. */
  category_key: z.string().nullable(),
  /**
   * v15 §7: the unit sold, as at sale time. `quantity` is in that unit; `base_quantity` = quantity ×
   * unit_factor (server). A product without units: null / null / 1. Optional until Railway serves v15.
   */
  product_unit_id: intSchema.nullable().optional(),
  unit_name: z.string().nullable().optional(),
  unit_factor: intSchema.optional(),
  base_quantity: intSchema.optional(),
});

export const invoicePaymentSchema = z.object({
  payment_id: intSchema,
  amount: moneyPairSchema,
  currency: z.string(),
  original_amount: decimalSchema,
  method: z.string(),
  paid_at: z.string(),
  is_voided: z.boolean(),
});

/** `Invoice.history[]` (v14): cancel, edits and payment voids, each with its reason. */
export const invoiceHistorySchema = z.object({
  action: z.string(),
  action_label: z.string(),
  reason: z.string().nullable(),
  /** Null when the system did it. */
  user: personSchema.nullable(),
  payment_id: intSchema.nullable(),
  at: z.string(),
});

/** `GET /invoices/{id}` and every invoice action. */
export const invoiceSchema = invoiceSummarySchema.extend({
  reissue: z.object({
    reason: z.string().nullable(),
    reason_label: z.string().nullable(),
    replaces: refSchema.nullable(),
    replaced_by: refSchema.nullable(),
  }),
  items: z.array(invoiceItemSchema),
  payments: z.array(invoicePaymentSchema),
  history: z.array(invoiceHistorySchema),
});

export const invoicePageSchema = z.object({
  items: z.array(invoiceSummarySchema),
  pagination: paginationSchema,
});

export const invoiceReturnSchema = z.object({
  id: intSchema,
  return_number: z.string(),
  processed_by: personSchema.nullable(),
  total: moneyPairSchema,
  returned_at: z.string(),
  reissued_invoice_id: intSchema.nullable(),
  items: z.array(
    z.object({
      invoice_item_id: intSchema,
      product_name: z.string(),
      quantity: intSchema,
      line_total: moneyPairSchema,
    }),
  ),
});
export const invoiceReturnsSchema = z.array(invoiceReturnSchema);

/** `GET /users` rows, used as the seller filter's options. */
export const sellerPageSchema = z.object({
  items: z.array(z.object({ id: intSchema, name: z.string(), role_label: z.string() })),
  pagination: paginationSchema,
});

/** `GET /customers` rows, used by the invoice customer picker. */
export const customerPageSchema = z.object({
  items: z.array(
    z.object({
      id: intSchema,
      name: z.string(),
      shop_name: z.string().nullable(),
      phone: z.string().nullable(),
    }),
  ),
  pagination: paginationSchema,
});

/** Any `POST /payments/{id}/void` answer: only the voided flag is read; the invoice is refetched. */
export const voidedPaymentSchema = z.object({ id: intSchema, is_voided: z.boolean() });

const reason = z.string().trim().min(1);
/** Prices are sent exactly as typed; 0 is refused. */
const typedPrice = z
  .string()
  .regex(/^\d{1,9}(\.\d{1,4})?$/)
  .refine((text) => /[1-9]/.test(text));

export const cancelRequestSchema = z.object({ reason });
export const voidPaymentRequestSchema = z.object({ reason });
export const paymentStatusRequestSchema = z.discriminatedUnion('payment_status', [
  z.object({
    payment_status: z.literal('paid'),
    currency: z.enum(['usd', 'syp']),
    method: z.enum(['cash', 'card', 'bank_transfer']),
    note: z.string().optional(),
  }),
  z.object({ payment_status: z.literal('unpaid'), reason: z.string().optional() }),
]);
export const addItemRequestSchema = z.object({
  product_id: z.number().int().positive(),
  quantity: z.number().int().positive(),
  reason,
});
export const quantityRequestSchema = z.object({ quantity: z.number().int().positive(), reason });
export const removeItemRequestSchema = z.object({ reason });
export const pricesRequestSchema = z.object({
  currency: z.enum(['usd', 'syp']),
  items: z.array(z.object({ id: z.number().int().positive(), adjusted_unit_price: typedPrice })).min(1),
  reason,
});
export const updateInvoiceRequestSchema = z.object({
  customer_id: z.number().int().positive().optional(),
  notes: z.string().optional(),
  reason,
});

export interface InvoiceFilters {
  page: number;
  /** Invoice number (sent as `search`). */
  number: string;
  customer: string;
  /** Seller id or ''. */
  seller: string;
  /** `YYYY-MM-DD` or '' (BF-04). */
  from: string;
  to: string;
  status: 'all' | 'final' | 'replaced' | 'cancelled';
  /** v14 `payment_status`; `debt` = "كل الديون" (`unpaid,partial`, v15 BF-46). */
  payment: 'all' | 'paid' | 'unpaid' | 'partial' | 'debt';
}

export type InvoiceSummary = z.infer<typeof invoiceSummarySchema>;
export type Invoice = z.infer<typeof invoiceSchema>;
export type InvoiceItem = z.infer<typeof invoiceItemSchema>;
export type InvoicePayment = z.infer<typeof invoicePaymentSchema>;
export type InvoiceHistoryEntry = z.infer<typeof invoiceHistorySchema>;
export type InvoicePage = z.infer<typeof invoicePageSchema>;
export type InvoiceReturn = z.infer<typeof invoiceReturnSchema>;
export type Seller = z.infer<typeof sellerPageSchema>['items'][number];
export type CustomerOption = z.infer<typeof customerPageSchema>['items'][number];
export type PaymentStatusRequest = z.input<typeof paymentStatusRequestSchema>;
export type AddItemRequest = z.input<typeof addItemRequestSchema>;
export type QuantityRequest = z.input<typeof quantityRequestSchema>;
export type PricesRequest = z.input<typeof pricesRequestSchema>;
export type UpdateInvoiceRequest = z.input<typeof updateInvoiceRequestSchema>;
