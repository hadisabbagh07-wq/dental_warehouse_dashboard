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
  /** v14: units sold with no known cost, so cost, profit and margin leave them out. */
  units_without_cost: intSchema.optional(),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** `GET /reports/dashboard`: only the parts the overview reads. */
export const dashboardSchema = z.object({
  exchange_rate: z
    .object({
      usd_to_syp: decimalSchema,
      /**
       * v15 (BF-09): the current rate minus the rate 30 days ago, signed; null if there was none
       * then. Absent before v15, so the overview shows the change only when the server sends it.
       */
      change_30d: decimalSchema.nullable().optional(),
    })
    .optional(),
  today: reportRowSchema,
  period: reportRowSchema.extend({ from: isoDate, to: isoDate }),
});

/**
 * A sales-series period: a day or a week by its first day ("2026-12-05"), a month as v14 sends
 * it ("2026-12"), read as its first day so every group keys the same way.
 */
const periodSchema = z.union([
  isoDate,
  z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .transform((month) => `${month}-01`),
]);

export const salesSeriesSchema = z.array(reportRowSchema.extend({ period: periodSchema }));

export const topProductsSchema = z.array(
  reportRowSchema.extend({ product_id: intSchema, product_name: z.string() }),
);

/** `GET /reports/sellers` (v14): `sales_share_percent` = the worker's share of the period's sales. */
export const sellersSchema = z.array(
  reportRowSchema.extend({
    seller_id: intSchema,
    seller_name: z.string(),
    /** Null when the period has no sales (not documented; handled defensively). */
    sales_share_percent: decimalSchema.nullable(),
  }),
);

/** `GET /reports/price-edits` (v14): lines sold at a price other than the list price, per seller. */
export const priceEditsSchema = z.array(
  z.object({
    seller_id: intSchema,
    seller_name: z.string(),
    invoices_count: intSchema,
    edited_lines: intSchema,
    increased_lines: intSchema,
    decreased_lines: intSchema,
    increase: moneyPairSchema,
    decrease: moneyPairSchema,
    net: moneyPairSchema,
  }),
);
export type PriceEdits = z.infer<typeof priceEditsSchema>;

/** `GET /reports/customers` (top customers by sales). Walk-in sales: one row, `customer_id: null`. */
export const customersReportSchema = z.array(
  reportRowSchema.extend({ customer_id: intSchema.nullable(), customer_name: z.string() }),
);

/** `GET /reports/categories` (v14, BF-41 done): sales per main category. */
export const categoriesReportSchema = z.array(
  reportRowSchema.extend({
    category_id: intSchema.optional(),
    category_key: z.string().nullable(),
    category_name: z.string(),
  }),
);

const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});

/**
 * `GET /reports/stagnant-products?days=&per_page=` (v14, BF-21 done): in stock, active, no sale
 * for `days` (or never sold and added before that). `days_without_sale` and `stock_value` (at
 * cost) come from the server.
 */
export const stagnantProductsSchema = z.object({
  items: z.array(
    z.object({
      product_id: intSchema,
      name: z.string(),
      product_code: z.string(),
      category_key: z.string().nullable(),
      stock_quantity: intSchema,
      stock_value: moneyPairSchema,
      cost_missing: z.boolean(),
      last_sold_at: z.string().nullable(),
      days_without_sale: intSchema,
    }),
  ),
  pagination: paginationSchema,
});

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
