import { z } from 'zod';
import { intSchema } from '@/core/api';
import { moneyPairSchema } from '@/core/money';

export const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});

/** The fields of `Product` the low-stock alerts read (the full schema lands with Phase 2). */
export const lowStockProductSchema = z.object({
  id: intSchema,
  name: z.string(),
  product_code: z.string(),
  stock_quantity: intSchema,
  min_stock_alert: intSchema,
});

export const lowStockPageSchema = z.object({
  items: z.array(lowStockProductSchema),
  pagination: paginationSchema,
});

export type LowStockPage = z.infer<typeof lowStockPageSchema>;

/** `Product.category` (v12): a subcategory has `key: null` and its main category in `parent`. */
export const productCategorySchema = z.object({
  id: intSchema,
  key: z.string().nullable(),
  name: z.string(),
  parent: z.object({ id: intSchema, key: z.string().nullable(), name: z.string() }).nullable(),
});

/** `Product` (docs/api_contract.md §4). `prices.cost` is sent to the super admin only (BF-12 for lists). */
export const productSchema = z.object({
  id: intSchema,
  name: z.string(),
  product_code: z.string(),
  /** Null on products imported without a maker (Al-Ameen import, v14). */
  manufacturer: z.string().nullable(),
  barcode: z.string().nullable(),
  description: z.string().nullable(),
  image_url: z.string().nullable(),
  category: productCategorySchema,
  prices: z.object({
    first: moneyPairSchema,
    second: moneyPairSchema,
    cost: moneyPairSchema.optional(),
  }),
  stock_quantity: intSchema,
  min_stock_alert: intSchema,
  is_low_stock: z.boolean(),
  is_active: z.boolean(),
  created_at: z.string(),
});

export const productPageSchema = z.object({
  items: z.array(productSchema),
  pagination: paginationSchema,
});

/** Typed decimals are sent exactly as typed; the server converts SYP and rounds (D7). */
const typedDecimal = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/);
const typedWhole = z.string().regex(/^\d{1,9}$/);

/** Body of `POST /products` (multipart) and `PUT /products/{id}` (JSON). */
export const productRequestSchema = z.object({
  name: z.string().min(1),
  product_code: z.string(),
  manufacturer: z.string().min(1),
  barcode: z.string(),
  category_id: z.number().int().positive(),
  price_currency: z.enum(['usd', 'syp']),
  cost_price: typedDecimal,
  first_price: typedDecimal,
  second_price: typedDecimal,
  min_stock_alert: typedWhole,
  /** New products only. */
  initial_stock: typedWhole.optional(),
  /** Edit only. */
  is_active: z.boolean().optional(),
});

export type ProductCategory = z.infer<typeof productCategorySchema>;
export type Product = z.infer<typeof productSchema>;
export type ProductPage = z.infer<typeof productPageSchema>;
export type ProductRequest = z.input<typeof productRequestSchema>;

/** Products page filters (URL search params). `active` is fake-only until BF-11. */
export interface ProductFilters {
  page: number;
  search: string;
  /** Main category key, or '' for all. */
  categoryKey: string;
  /** A subcategory id, or null. */
  subcategoryId: number | null;
  manufacturer: string;
  lowStock: boolean;
  active: 'all' | 'active' | 'inactive';
}
