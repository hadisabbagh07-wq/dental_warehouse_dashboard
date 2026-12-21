import { z } from 'zod';
import { JsonNumber } from './exact-json';

/**
 * Non-money JSON numbers (ids, counts, HTTP codes). `parseJsonExact` turns every number into a
 * `JsonNumber`; ids and counts must be safe integers. Money uses `decimalSchema` (core/money).
 */
export const intSchema = z.unknown().transform((value, ctx): number => {
  const text = value instanceof JsonNumber ? value.source : null;
  if (text !== null && /^-?\d+$/.test(text)) {
    const parsed = Number.parseInt(text, 10);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  ctx.addIssue({ code: 'custom', message: 'Expected an integer' });
  return z.NEVER;
});
