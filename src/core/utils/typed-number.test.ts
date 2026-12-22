import { describe, expect, it } from 'vitest';
import { normaliseTypedNumber } from './typed-number';

describe('normaliseTypedNumber', () => {
  it.each([
    ['١٣٬٠٠٠٫٥', '13000.5'],
    [' 1,200.50 ', '1200.50'],
    ['12 500', '12500'],
    ['abc', 'abc'],
  ])('%s → %s', (input, expected) => {
    expect(normaliseTypedNumber(input)).toBe(expected);
  });
});
