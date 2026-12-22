import { z } from 'zod';
import { ar } from '@/core/i18n/ar';
import { normaliseTypedNumber } from '@/core/utils/typed-number';

/** Typed text → the exact decimal string sent to the server. Never parsed into a number. */
export const normaliseRateInput = normaliseTypedNumber;

export const rateFormSchema = z.object({
  usd_to_syp: z
    .string()
    .transform(normaliseRateInput)
    .pipe(
      z
        .string()
        .min(1, ar.rate.required)
        .regex(/^\d{1,9}(\.\d{1,2})?$/, ar.rate.invalid)
        .refine((value) => !/^0+(\.0+)?$/.test(value), ar.rate.invalid),
    ),
});

export type RateFormInput = z.input<typeof rateFormSchema>;
export type RateFormOutput = z.output<typeof rateFormSchema>;
