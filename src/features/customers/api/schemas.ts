import { z } from 'zod';
import { intSchema } from '@/core/api';
import { moneyPairSchema } from '@/core/money';

const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});

/**
 * v12 `Customer`. Customers have no type and no price: the seller picks the price on each line
 * (Saleh, 22 Dec 2026), so v12's `price_tier` is neither read nor sent.
 */
export const customerSchema = z.object({
  id: intSchema,
  name: z.string(),
  shop_name: z.string().nullable(),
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

/** `POST /customers`, `PUT /customers/{id}`. */
export const customerRequestSchema = z.object({
  name: z.string().trim().min(1).max(255),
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
  debt: 'all' | 'with' | 'without';
}

export type Customer = z.infer<typeof customerSchema>;
export type CustomerListItem = z.infer<typeof customerListItemSchema>;
export type CustomerPage = z.infer<typeof customerPageSchema>;
export type CustomerRequest = z.infer<typeof customerRequestSchema>;
export type Account = z.infer<typeof accountSchema>;
