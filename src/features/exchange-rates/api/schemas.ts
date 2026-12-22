import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema } from '@/core/money';

export const currentRateSchema = z.object({ usd_to_syp: decimalSchema, currency: z.string() });

export const exchangeRateSchema = z.object({
  id: intSchema,
  usd_to_syp: decimalSchema,
  set_by: z.object({ id: intSchema, name: z.string() }).nullable(),
  created_at: z.string(),
});

/** Request: the rate exactly as typed (decimal string); the server validates and converts. */
export const setRateRequestSchema = z.object({ usd_to_syp: z.string().regex(/^\d+(\.\d+)?$/) });

export const exchangeRatePageSchema = z.object({
  items: z.array(exchangeRateSchema),
  pagination: z.object({
    current_page: intSchema,
    last_page: intSchema,
    per_page: intSchema.optional(),
    total: intSchema.optional(),
  }),
});

export type CurrentRate = z.infer<typeof currentRateSchema>;
export type ExchangeRate = z.infer<typeof exchangeRateSchema>;
export type SetRateRequest = z.infer<typeof setRateRequestSchema>;
export type ExchangeRatePage = z.infer<typeof exchangeRatePageSchema>;
