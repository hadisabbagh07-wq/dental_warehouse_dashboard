import { describe, expect, it } from 'vitest';
import { asTypedDecimal, normaliseTypedNumber } from './typed-number';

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

describe('asTypedDecimal', () => {
  it.each([
    ['78000.00', '78000'],
    ['2.50', '2.5'],
    ['0.05', '0.05'],
    ['1200', '1200'],
  ])('%s → %s', (input, expected) => {
    expect(asTypedDecimal(input)).toBe(expected);
  });
});
