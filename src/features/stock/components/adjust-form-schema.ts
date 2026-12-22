import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import type { StockAdjustRequest } from '../api/schemas';
import { stockCopy } from '../copy';

const copy = stockCopy.adjust;

export const adjustFormSchema = z.object({
  quantity: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(
      z
        .string()
        .min(1, copy.quantityRequired)
        .regex(/^\d{1,6}$/, copy.invalidQuantity)
        .refine((text) => Number.parseInt(text, 10) > 0, copy.invalidQuantity),
    ),
  reason: z.string().trim().min(1, copy.reasonRequired).max(255),
});

export type AdjustFormInput = z.input<typeof adjustFormSchema>;
export type AdjustFormOutput = z.output<typeof adjustFormSchema>;

/** v12 adds stock only (`type: "purchase"`); the required reason goes in `note` (BF-10). */
export function adjustToRequest(values: AdjustFormOutput): StockAdjustRequest {
  return { quantity: Number.parseInt(values.quantity, 10), type: 'purchase', note: values.reason };
}
