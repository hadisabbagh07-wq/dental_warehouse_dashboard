import { z } from 'zod';
import { intSchema } from '@/core/api';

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
