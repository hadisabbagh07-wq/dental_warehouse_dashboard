import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema, moneyPairSchema } from '@/core/money';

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

/** `Product.images[]` (v14): up to 6, ordered by `sort_order`; one of them is the primary photo. */
export const productImageSchema = z.object({
  id: intSchema,
  url: z.string(),
  sort_order: intSchema,
  is_primary: z.boolean(),
});

/** A price tier the server lists in `missing_prices` (its amount is 0 and means "not known"). */
const PRICE_SLOTS = ['first', 'second'] as const;
export type PriceSlot = (typeof PRICE_SLOTS)[number];

const priceSlots = z
  .array(z.string())
  .transform((tiers) => tiers.filter((tier): tier is PriceSlot => PRICE_SLOTS.some((slot) => slot === tier)));

/**
 * v15 §7 `Product.units[]` (packaging): the base unit (factor 1) and up to 2 more. Stock and the
 * product's cost stay in the base unit; a unit's cost and prices are the server's. The base unit's
 * prices, barcode and max discount are the product's own.
 */
export const productUnitSchema = z.object({
  id: intSchema,
  unit_id: intSchema,
  name: z.string(),
  /** How many base units one of this unit holds ("علبة = 10 قطعة" → 10). */
  factor: intSchema,
  is_base: z.boolean(),
  /** `cost` reaches the super admin only. */
  prices: z.object({ cost: moneyPairSchema.optional(), first: moneyPairSchema, second: moneyPairSchema }),
  barcode: z.string().nullable(),
  /** `null` = the product's own percent; `100` = no limit (v15). */
  first_max_discount_percent: decimalSchema.nullable(),
  second_max_discount_percent: decimalSchema.nullable(),
  min_prices: z.object({ first: moneyPairSchema.nullable(), second: moneyPairSchema.nullable() }),
  missing_prices: priceSlots,
  sort_order: intSchema.optional(),
});

/** v15 `stock_breakdown`: the stock in the biggest units first (43 → 4 علب + 3 قطع). */
export const stockBreakdownSchema = z.array(z.object({ name: z.string(), qty: intSchema }));

/** At most 5 recognition texts per product (what is printed on the box; photo search only). */
export const RECOGNITION_TEXTS_MAX = 5;

/**
 * v16 `data.warnings` of an edit (`PATCH` / `PUT`; `POST` has none): a recognition text that another
 * active product uses. The product IS saved, so an unexpected shape shows nothing instead of
 * failing the save. Only the server's message is shown.
 */
const warningsSchema = z
  .array(z.object({ message: z.string() }).transform((warning) => warning.message))
  .catch([]);

/** `Product` (docs/api_contract.md §4, v14). `prices.cost` and `cost_missing` reach the super admin only. */
export const productSchema = z.object({
  id: intSchema,
  name: z.string(),
  product_code: z.string(),
  /** Null on products imported without a maker (Al-Ameen import, v14). */
  manufacturer: z.string().nullable(),
  barcode: z.string().nullable(),
  description: z.string().nullable(),
  /** The primary photo's URL (same as the primary `images[]` entry), or null. */
  image_url: z.string().nullable(),
  images: z.array(productImageSchema),
  /** The main category's key; null for a main category created in the dashboard (v14). */
  category_key: z.string().nullable(),
  category: productCategorySchema,
  /** The currency the prices were typed in; the server converts the other one. */
  price_currency: z.enum(['usd', 'syp']),
  prices: z.object({
    first: moneyPairSchema,
    second: moneyPairSchema,
    cost: moneyPairSchema.optional(),
  }),
  /** Tiers whose price is not known yet: their amount is 0 and is shown as "غير محدد". */
  missing_prices: z
    .array(z.string())
    .transform((tiers) =>
      tiers.filter((tier): tier is PriceSlot => PRICE_SLOTS.some((slot) => slot === tier)),
    ),
  /** True when the cost is not known (its amount is 0). Super admin only. */
  cost_missing: z.boolean().optional(),
  /** 0–100, or null for no limit. */
  first_max_discount_percent: decimalSchema.nullable(),
  second_max_discount_percent: decimalSchema.nullable(),
  /** The lowest price the server accepts per tier (from the max discount), or null for no limit. */
  min_prices: z.object({ first: moneyPairSchema.nullable(), second: moneyPairSchema.nullable() }),
  stock_quantity: intSchema,
  /** v17: base units held by open drafts, not part of `stock_quantity`. Optional until Railway serves v17. */
  reserved_quantity: intSchema.optional().default(0),
  min_stock_alert: intSchema,
  is_low_stock: z.boolean(),
  is_active: z.boolean(),
  created_at: z.string(),
  /** v15: empty = no units, the product works as before. Optional until Railway serves v15. */
  units: z.array(productUnitSchema).optional().default([]),
  stock_breakdown: stockBreakdownSchema.optional().default([]),
  /** v16: free texts printed on the box, used only to recognise the product in a photo (up to 5). */
  recognition_texts: z
    .array(z.string())
    .nullish()
    .transform((texts) => texts ?? []),
  /** v16: only in the answer of an edit. */
  warnings: warningsSchema.optional().default([]),
});

export type ProductUnit = z.infer<typeof productUnitSchema>;
export type StockBreakdown = z.infer<typeof stockBreakdownSchema>;

/** Why a product "بحاجة لإكمال" (BF-44, fake-only): decided by the server, never by the UI. */
export const NEEDS_REASONS = [
  'missing_prices',
  'cost_missing',
  'no_images',
  'no_description',
  'out_of_stock',
  'general_subcategory',
] as const;
export type NeedsReason = (typeof NEEDS_REASONS)[number];

/**
 * `GET /products/needs-completion/counts` (v15, BF-44): products matching the other list filters,
 * in all (at least one reason, not the sum) and per reason. `cost_missing` is absent for an admin.
 */
export const needsCompletionCountsSchema = z.object({
  all: intSchema,
  missing_prices: intSchema,
  cost_missing: intSchema.optional(),
  no_images: intSchema,
  no_description: intSchema,
  out_of_stock: intSchema,
  general_subcategory: intSchema,
});

export type NeedsCompletionCounts = z.infer<typeof needsCompletionCountsSchema>;

export const productPageSchema = z.object({
  items: z.array(productSchema),
  pagination: paginationSchema,
});

/** Typed decimals are sent exactly as typed; the server converts SYP and rounds (D7). */
const typedDecimal = z.string().regex(/^\d{1,9}(\.\d{1,4})?$/);
const typedWhole = z.string().regex(/^\d{1,9}$/);

/**
 * v15 §7: a product's units in the request. The whole list is sent
 * (replace); `[]` removes every unit. The base unit (factor 1) carries no prices of its own: it
 * uses the product's. Extra units' prices are typed in `price_currency`; a price left out keeps the
 * server's. A `null` percent = the product's own; `null` barcode = none.
 */
export const productUnitRequestSchema = z.object({
  unit_id: z.number().int().positive(),
  factor: z.number().int().positive(),
  is_base: z.boolean(),
  first_price: z.string().optional(),
  second_price: z.string().optional(),
  barcode: z.string().nullable().optional(),
  first_max_discount_percent: z.string().nullable().optional(),
  second_max_discount_percent: z.string().nullable().optional(),
});
export type ProductUnitRequest = z.input<typeof productUnitRequestSchema>;
const productUnitsRequestSchema = z.array(productUnitRequestSchema).max(3);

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
  /** v15 §7: sent only when the product has units (create) or they changed (edit). */
  units: productUnitsRequestSchema.optional(),
  /** The whole list (replace); `[]` removes them all. */
  recognition_texts: z.array(z.string().min(2).max(100)).max(RECOGNITION_TEXTS_MAX).optional(),
});

/** 0–100 with up to 2 decimals, as typed (no maths in the UI). */
const typedPercent = z.string().regex(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/);

/**
 * Body of `PATCH /products/{id}` (v14, PR C): only the fields that changed are sent. Prices are
 * typed in `price_currency` (the product's own, or the one switched to); `cost_price` too
 * (Saleh, 2026-12-24). `description` and the two max-discount percents send `null` to clear.
 */
export const productPatchSchema = productRequestSchema
  .omit({ initial_stock: true })
  .partial()
  .extend({
    description: z.string().min(1).nullable().optional(),
    first_max_discount_percent: typedPercent.nullable().optional(),
    second_max_discount_percent: typedPercent.nullable().optional(),
  });

export type ProductPatch = z.input<typeof productPatchSchema>;

/** `PATCH /products/bulk` (v14, PR E): up to 2000 products to one category, all or none. */
export const PRODUCT_BULK_MAX = 2000;
export const productBulkMoveSchema = z.object({
  product_ids: z.array(z.number().int().positive()).min(1).max(PRODUCT_BULK_MAX),
  category_id: z.number().int().positive(),
});
export type ProductBulkMove = z.input<typeof productBulkMoveSchema>;
export const productBulkMoveResultSchema = z.object({
  updated_count: intSchema,
  category: z.object({ id: intSchema, name: z.string() }),
});
export type ProductBulkMoveResult = z.infer<typeof productBulkMoveResultSchema>;

/** Photos (v14): at most 6, jpg / png / webp, 4 MB each. */
export const PRODUCT_MAX_IMAGES = 6;
export const PRODUCT_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Body of `PATCH /products/{id}/images`: `order` = ALL image ids in the new order. */
export const productImagesArrangeSchema = z
  .object({
    order: z.array(z.number().int().positive()).optional(),
    primary_id: z.number().int().positive().optional(),
  })
  .refine((body) => body.order !== undefined || body.primary_id !== undefined);
export type ProductImagesArrange = z.input<typeof productImagesArrangeSchema>;
export type ProductCategory = z.infer<typeof productCategorySchema>;
export type Product = z.infer<typeof productSchema>;
export type ProductImage = z.infer<typeof productImageSchema>;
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
  /** "بحاجة لإكمال" (BF-44, fake-only): '' = off, 'any' = any reason, or one reason. */
  needs: '' | 'any' | NeedsReason;
}
