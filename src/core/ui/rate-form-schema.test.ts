import { describe, expect, it } from 'vitest';
import { normaliseRateInput, rateFormSchema } from './rate-form-schema';

describe('rate form', () => {
  it.each([
    ['13000', '13000'],
    [' 13,000.50 ', '13000.50'],
    ['١٣٠٠٠', '13000'],
    ['١٣٬٠٠٠٫٥', '13000.5'],
    ['13 000', '13000'],
  ])('normalises %j → %j', (input, output) => {
    expect(normaliseRateInput(input)).toBe(output);
  });

  it.each(['', '0', '0.00', 'abc', '13000.123', '-5', '1e4'])('rejects %j', (input) => {
    expect(rateFormSchema.safeParse({ usd_to_syp: input }).success).toBe(false);
  });

  it('keeps the exact text it sends', () => {
    expect(rateFormSchema.parse({ usd_to_syp: '13000.50' })).toEqual({ usd_to_syp: '13000.50' });
  });
});
