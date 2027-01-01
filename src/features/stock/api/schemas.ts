import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema, moneyPairSchema } from '@/core/money';

const paginationSchema = z.object({
  current_page: intSchema,
  last_page: intSchema,
  per_page: intSchema,
  total: intSchema,
});

/** Known values; anything else becomes `unknown`, so a new backend type never crashes the page. */
const known = <T extends string>(values: readonly [T, ...T[]]) =>
  z
    .string()
    .transform((value): T | 'unknown' =>
      (values as readonly string[]).includes(value) ? (value as T) : 'unknown',
    );

/** `StockMovement` (docs/api_contract.md §4). `quantity` is signed: sales are negative. */
export const stockMovementSchema = z.object({
  id: intSchema,
  product: z.object({ id: intSchema, name: z.string(), stock_quantity: intSchema }),
  user: z.object({ id: intSchema, name: z.string() }).nullable(),
  quantity: intSchema,
  /** v14 adds `import` (stock import page). v17: real movements only, never a draft's reservation. */
  type: known(['sale', 'return', 'purchase', 'adjustment', 'import']),
  /** `ai`: a line added by photo before v17 (v17 writes `invoice`). */
  source: known(['manual', 'purchase', 'invoice', 'ai']),
  invoice_id: intSchema.nullable(),
  purchase_invoice_id: intSchema.nullable(),
  note: z.string().nullable(),
  created_at: z.string(),
});

export const stockMovementPageSchema = z.object({
  items: z.array(stockMovementSchema),
  pagination: paginationSchema,
});

/**
 * `POST /products/{id}/stock`. v12 only adds stock (`type: "purchase"`, quantity > 0); other
 * types and negative quantities are BF-10. The required reason is sent as `note`.
 */
export const stockAdjustRequestSchema = z.object({
  quantity: z.number().int().positive(),
  type: z.literal('purchase'),
  note: z.string().min(1),
});

/** `GET /reports/inventory` (docs/api_contract.md §9). */
export const inventorySchema = z.object({
  products_total: intSchema,
  products_active: intSchema,
  low_stock_count: intSchema,
  out_of_stock_count: intSchema,
  stock_value: z.object({
    at_cost: moneyPairSchema,
    at_first_price: moneyPairSchema,
    at_second_price: moneyPairSchema,
  }),
});

export type StockMovement = z.infer<typeof stockMovementSchema>;
export type StockMovementPage = z.infer<typeof stockMovementPageSchema>;
export type StockAdjustRequest = z.input<typeof stockAdjustRequestSchema>;
export type Inventory = z.infer<typeof inventorySchema>;

/** The file of `POST /products/import?type=stock`: .xlsx, at most 5 MB (v14). */
export const STOCK_IMPORT_MAX_BYTES = 5 * 1024 * 1024;

/**
 * `POST /products/import?type=stock` answer, preview (`dry_run: true`) or saved. `quantity_after`
 * is the counted quantity (it replaces the stock). Costs are single decimals; their currency is
 * not stated in v14 (USD in every example): BF-45.
 */
export const stockImportResultSchema = z.object({
  dry_run: z.boolean(),
  summary: z.object({
    rows: intSchema,
    quantity_changed: intSchema,
    cost_changed: intSchema,
    /** v16. */
    recognition_texts_changed: intSchema.optional().default(0),
    unchanged: intSchema,
    errors_count: intSchema,
  }),
  changes: z.array(
    z.object({
      row: intSchema,
      product_id: intSchema,
      product_code: z.string(),
      name: z.string(),
      quantity_before: intSchema,
      quantity_after: intSchema,
      cost_before: decimalSchema.nullable(),
      cost_after: decimalSchema.nullable(),
      /** v16: only when the file has the `recognition_texts` column. */
      recognition_texts_before: z.array(z.string()).optional(),
      recognition_texts_after: z.array(z.string()).optional(),
    }),
  ),
  errors: z.array(z.object({ row: intSchema, product_code: z.string().nullable(), message: z.string() })),
});

export type StockImportResult = z.infer<typeof stockImportResultSchema>;
