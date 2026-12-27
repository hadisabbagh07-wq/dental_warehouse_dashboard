import { z } from 'zod';
import { intSchema } from '@/core/api';

/**
 * A unit of measure (proposed v15, fake-only until it ships): قطعة، علبة، كرتونة…
 * `products_count` (how many products use it) is our proposal so the UI can offer delete only on
 * an unused unit; the server refuses a delete either way.
 */
export const unitSchema = z.object({
  id: intSchema,
  name: z.string(),
  is_active: z.boolean(),
  products_count: intSchema.optional(),
});

export const unitListSchema = z.array(unitSchema);

/** `POST /units` and `PATCH /units/{id}` (super admin). */
export const unitRequestSchema = z.object({
  name: z.string().trim().min(1).max(50),
  is_active: z.boolean().optional(),
});

export type Unit = z.infer<typeof unitSchema>;
export type UnitRequest = z.infer<typeof unitRequestSchema>;
