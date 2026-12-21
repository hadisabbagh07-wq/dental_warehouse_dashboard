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
  today: reportRowSchema,
  period: reportRowSchema.extend({ from: isoDate, to: isoDate }),
});

export const salesSeriesSchema = z.array(reportRowSchema.extend({ period: isoDate }));

export const topProductsSchema = z.array(
  reportRowSchema.extend({ product_id: intSchema, product_name: z.string() }),
);

/** BF-21 (fake-only): products without a sale for N days. */
export const stagnantProductsSchema = z.array(
  z.object({
    product: z.object({ id: intSchema, name: z.string(), product_code: z.string() }),
    stock_quantity: intSchema,
    last_sold_at: z.string().nullable(),
  }),
);

export type TopProducts = z.infer<typeof topProductsSchema>;
export type StagnantProducts = z.infer<typeof stagnantProductsSchema>;
export type TopProductsSort = 'quantity' | 'profit';
export type ReportRow = z.infer<typeof reportRowSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;
export type SalesSeries = z.infer<typeof salesSeriesSchema>;
export type SeriesGroup = 'day' | 'week' | 'month';
