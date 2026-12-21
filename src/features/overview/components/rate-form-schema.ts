import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import { overviewCopy } from '../copy';

/** Typed text → the exact decimal string sent to the server. Never parsed into a number. */
export const normaliseRateInput = normaliseTypedNumber;

export const rateFormSchema = z.object({
  usd_to_syp: z
    .string()
    .transform(normaliseRateInput)
    .pipe(
      z
        .string()
        .min(1, overviewCopy.rate.required)
        .regex(/^\d{1,9}(\.\d{1,2})?$/, overviewCopy.rate.invalid)
        .refine((value) => !/^0+(\.0+)?$/.test(value), overviewCopy.rate.invalid),
    ),
});

export type RateFormInput = z.input<typeof rateFormSchema>;
export type RateFormOutput = z.output<typeof rateFormSchema>;
