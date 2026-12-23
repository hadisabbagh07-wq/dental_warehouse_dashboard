import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema, moneyPairSchema } from '@/core/money';

/** `ReportRow` (docs/api_contract.md §8). Every amount is computed by the server. */
export const reportRowSchema = z.object({
  invoices_count: intSchema,
  units_sold: intSchema,
  revenue: moneyPairSchema,
  list_revenue: moneyPairSchema,
  cost: moneyPairSchema,
  profit: z.object({
    from_list_prices: moneyPairSchema,
    from_price_adjustments: moneyPairSchema,
    total: moneyPairSchema,
  }),
  /** Null when there is no revenue to divide by (not documented; handled defensively). */
  margin_percent: decimalSchema.nullable(),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** `GET /reports/dashboard`: only the parts the overview reads. */
export const dashboardSchema = z.object({
  exchange_rate: z
    .object({
      usd_to_syp: decimalSchema,
      /** Fake-only until BF-09: rate change since the start of the period. */
      change: decimalSchema.nullable().optional(),
    })
    .optional(),
  today: reportRowSchema,
  period: reportRowSchema.extend({ from: isoDate, to: isoDate }),
});

export const salesSeriesSchema = z.array(reportRowSchema.extend({ period: isoDate }));

export const topProductsSchema = z.array(
  reportRowSchema.extend({ product_id: intSchema, product_name: z.string() }),
);

/** `GET /reports/sellers`. `share_percent` (BF-05) and `price_edits_count` (BF-06) are fake-only. */
export const sellersSchema = z.array(
  reportRowSchema.extend({
    seller_id: intSchema,
    seller_name: z.string(),
    share_percent: decimalSchema.nullable().optional(),
    price_edits_count: intSchema.optional(),
  }),
);

/** `GET /reports/customers` (top customers by sales). */
export const customersReportSchema = z.array(
  reportRowSchema.extend({ customer_id: intSchema, customer_name: z.string() }),
);

/** BF-41 (fake-only): `GET /reports/categories`, sales per main category key. */
export const categoriesReportSchema = z.array(
  reportRowSchema.extend({ category_key: z.string().nullable(), category_name: z.string() }),
);

/** BF-21 (fake-only): products without a sale for N days. */
export const stagnantProductsSchema = z.array(
  z.object({
    product: z.object({ id: intSchema, name: z.string(), product_code: z.string() }),
    stock_quantity: intSchema,
    last_sold_at: z.string().nullable(),
  }),
);

export type Sellers = z.infer<typeof sellersSchema>;
export type TopProducts = z.infer<typeof topProductsSchema>;
export type StagnantProducts = z.infer<typeof stagnantProductsSchema>;
export type TopProductsSort = 'quantity' | 'profit';
export type ReportRow = z.infer<typeof reportRowSchema>;
export type CustomersReport = z.infer<typeof customersReportSchema>;
export type CategoriesReport = z.infer<typeof categoriesReportSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;
export type SalesSeries = z.infer<typeof salesSeriesSchema>;
export type SeriesGroup = 'day' | 'week' | 'month';
