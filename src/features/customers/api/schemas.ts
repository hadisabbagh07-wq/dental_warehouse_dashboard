import { z } from 'zod';
import { intSchema } from '@/core/api';
import { moneyPairSchema } from '@/core/money';

const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});

/** Target customer types (handoff [10], D3). */
export const CUSTOMER_TYPES = ['doctor', 'student', 'pharmacist', 'lab', 'public'] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

/**
 * v12 `Customer` plus the target `type` / `type_label` ([10]: fake-only until the backend ships it).
 * v12's `price_tier` is still read but never shown: the dashboard speaks of customer types.
 */
export const customerSchema = z.object({
  id: intSchema,
  name: z.string(),
  shop_name: z.string().nullable(),
  type: z.string().optional(),
  type_label: z.string().optional(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  created_at: z.string(),
});

/** A list row. `debt` (what the customer still owes) is fake-only until BF-37. */
export const customerListItemSchema = customerSchema.extend({ debt: moneyPairSchema.optional() });
export const customerPageSchema = z.object({
  items: z.array(customerListItemSchema),
  pagination: paginationSchema,
});

/** `POST /customers`, `PUT /customers/{id}`. `type` only where the server has it ([10]). */
export const customerRequestSchema = z.object({
  name: z.string().trim().min(1).max(255),
  type: z.enum(CUSTOMER_TYPES).optional(),
  shop_name: z.string().nullable(),
  phone: z.string(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
});

/** `GET /customers/{id}/account`: every amount is the server's. */
export const accountSchema = z.object({
  invoiced: moneyPairSchema,
  paid: moneyPairSchema,
  outstanding_debt: moneyPairSchema,
  overdue_debt: moneyPairSchema,
  credit: moneyPairSchema,
  net_balance: moneyPairSchema,
  open_invoices_count: intSchema,
  open_invoices: z.array(
    z.object({
      id: intSchema,
      invoice_number: z.string(),
      finalized_at: z.string(),
      due_date: z.string().nullable(),
      is_overdue: z.boolean(),
      payment_status: z.string(),
      total: moneyPairSchema,
      paid: moneyPairSchema,
      due: moneyPairSchema,
    }),
  ),
});

export interface CustomerFilters {
  page: number;
  search: string;
  type: 'all' | CustomerType;
  debt: 'all' | 'with' | 'without';
}

export type Customer = z.infer<typeof customerSchema>;
export type CustomerListItem = z.infer<typeof customerListItemSchema>;
export type CustomerPage = z.infer<typeof customerPageSchema>;
export type CustomerRequest = z.infer<typeof customerRequestSchema>;
export type Account = z.infer<typeof accountSchema>;
