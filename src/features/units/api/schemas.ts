import { z } from 'zod';
import { intSchema } from '@/core/api';

/**
 * A unit of measure (v15 §7): قطعة، علبة، كرتونة… No delete in v15: a unit is deactivated, and
 * products that use it keep it. Hidden on the real API until Railway serves v15 (`capabilities.units`).
 */
export const unitSchema = z.object({
  id: intSchema,
  name: z.string(),
  is_active: z.boolean(),
});

export const unitListSchema = z.array(unitSchema);

/** `POST /units` and `PATCH /units/{id}` (super admin). */
export const unitRequestSchema = z.object({
  name: z.string().trim().min(1).max(50),
  is_active: z.boolean().optional(),
});

export type Unit = z.infer<typeof unitSchema>;
export type UnitRequest = z.infer<typeof unitRequestSchema>;
