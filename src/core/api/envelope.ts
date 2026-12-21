import { z } from 'zod';
import { intSchema } from './json-schemas';

/** `{ success, code, message, data }` (docs/api_contract.md, Envelope); `data` is checked by the caller's schema. */
export const successEnvelopeSchema = z.object({
  success: z.literal(true),
  code: intSchema,
  message: z.string(),
  data: z.unknown(),
});

export const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  code: intSchema,
  message: z.string(),
  data: z
    .object({
      error_code: z.string(),
      errors: z.record(z.string(), z.array(z.string())).optional(),
    })
    .nullable(),
});
