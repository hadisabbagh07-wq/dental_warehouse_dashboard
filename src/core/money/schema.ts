import { z } from 'zod';
import { JsonNumber } from '@/core/api/exact-json';
import { type Decimal, InvalidDecimalError, toDecimal } from './decimal';

/**
 * Accepts a JSON number parsed by `parseJsonExact` (today's API) or a decimal string
 * (BF-01: display-ready strings). Anything else is a validation issue, never a float.
 */
export const decimalSchema = z.unknown().transform((value, ctx): Decimal => {
  const text = value instanceof JsonNumber ? value.source : typeof value === 'string' ? value : null;
  if (text !== null) {
    try {
      return toDecimal(text);
    } catch (error) {
      if (!(error instanceof InvalidDecimalError)) throw error;
    }
  }
  ctx.addIssue({ code: 'custom', message: 'Expected an exact decimal amount' });
  return z.NEVER;
});

export const moneyPairSchema = z.object({ usd: decimalSchema, syp: decimalSchema });

export type MoneyPair = z.infer<typeof moneyPairSchema>;
