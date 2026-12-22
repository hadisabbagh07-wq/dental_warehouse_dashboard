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

/** `Purchase` as listed (docs/api_contract.md §5); unknown statuses keep the server's label. */
export const purchaseSchema = z.object({
  id: intSchema,
  purchase_number: z.string(),
  status: z
    .string()
    .transform((value): 'final' | 'cancelled' | 'unknown' =>
      value === 'final' || value === 'cancelled' ? value : 'unknown',
    ),
  status_label: z.string(),
  supplier_name: z.string(),
  supplier_invoice_number: z.string().nullable(),
  purchased_at: z.string(),
  currency: z.string(),
  exchange_rate: decimalSchema,
  items_count: intSchema,
  total_quantity: intSchema,
  total: moneyPairSchema,
  notes: z.string().nullable(),
  user: personSchema.nullable(),
  cancelled_by: personSchema.nullable().optional(),
  cancelled_at: z.string().nullable(),
  created_at: z.string(),
});

export const purchaseLineSchema = z.object({
  id: intSchema,
  product_id: intSchema,
  product_name: z.string(),
  product_code: z.string(),
  barcode: z.string().nullable(),
  quantity: intSchema,
  stock_quantity_now: intSchema,
  unit_cost: moneyPairSchema,
  line_total: moneyPairSchema,
});

/** `GET /purchases/{id}`, create and cancel: with the lines and their costs (super admin). */
export const purchaseDetailsSchema = purchaseSchema.extend({ items: z.array(purchaseLineSchema) });

export const purchasePageSchema = z.object({
  items: z.array(purchaseSchema),
  pagination: paginationSchema,
});

/** Typed prices are sent exactly as typed; 0 is refused here and by the server. */
const typedPrice = z
  .string()
  .regex(/^\d{1,9}(\.\d{1,4})?$/)
  .refine((text) => /[1-9]/.test(text));

/** `POST /purchases` (docs/api_contract.md §5). Totals come back from the server. */
export const purchaseRequestSchema = z.object({
  supplier_name: z.string().min(1),
  supplier_invoice_number: z.string().optional(),
  purchased_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currency: z.enum(['usd', 'syp']),
  update_cost_price: z.boolean(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z.number().int().positive(),
        unit_cost: typedPrice,
        first_price: typedPrice.optional(),
        second_price: typedPrice.optional(),
      }),
    )
    .min(1),
});

export interface PurchaseFilters {
  page: number;
  supplier: string;
  /** `YYYY-MM-DD` or ''. */
  from: string;
  to: string;
  status: 'all' | 'final' | 'cancelled';
}

export type Purchase = z.infer<typeof purchaseSchema>;
export type PurchaseDetails = z.infer<typeof purchaseDetailsSchema>;
export type PurchaseLine = z.infer<typeof purchaseLineSchema>;
export type PurchasePage = z.infer<typeof purchasePageSchema>;
export type PurchaseRequest = z.input<typeof purchaseRequestSchema>;
