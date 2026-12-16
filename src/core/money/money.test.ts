import { describe, expect, it } from 'vitest';
import { JsonNumber, parseJsonExact } from '@/core/api/exact-json';
import {
  type Decimal,
  InvalidDecimalError,
  decimalSchema,
  formatDecimal,
  formatPercent,
  formatRate,
  formatSyp,
  formatSypAmount,
  formatUsd,
  isDecimal,
  moneyPairSchema,
  roundHalfUp,
  signOf,
  toDecimal,
} from './index';

const d = (text: string) => toDecimal(text);

describe('toDecimal', () => {
  it.each([
    ['57.8556', '57.8556'],
    ['0', '0'],
    ['-0', '0'],
    ['-0.00', '0.00'],
    ['007', '7'],
    ['0.10', '0.10'],
    ['-3', '-3'],
    ['1.5e3', '1500'],
    ['1.5E+3', '1500'],
    ['2e-3', '0.002'],
    ['12.345e-1', '1.2345'],
    ['12.345e1', '123.45'],
    ['-4.2e1', '-42'],
    [' 12.5 ', '12.5'],
  ])('%s → %s', (input, expected) => {
    expect(toDecimal(input)).toBe(expected);
  });

  it.each(['', 'abc', '1,000', '1.', '.5', '--1', '+1', '1e', 'NaN', 'Infinity'])('rejects %j', (input) => {
    expect(() => toDecimal(input)).toThrow(InvalidDecimalError);
  });
});

describe('toDecimal exponent bound', () => {
  it.each(['1e-999999999', '1e999999999', '5e65', '5e-65'])(
    'rejects %s without building huge strings',
    (input) => {
      expect(() => toDecimal(input)).toThrow(InvalidDecimalError);
      expect(decimalSchema.safeParse(new JsonNumber(input)).success).toBe(false);
    },
  );

  it('accepts exponents up to the bound', () => {
    expect(toDecimal('1e-64')).toBe(`0.${'0'.repeat(63)}1`);
  });
});

describe('isDecimal / signOf', () => {
  it('recognises plain decimal strings only', () => {
    expect(isDecimal('12.30')).toBe(true);
    expect(isDecimal('-1')).toBe(true);
    expect(isDecimal('1e3')).toBe(false);
    expect(isDecimal('007')).toBe(false);
    expect(isDecimal('-0')).toBe(false);
    expect(isDecimal('0.10')).toBe(true);
    expect(isDecimal(12.3)).toBe(false);
  });

  it.each([
    ['0', 0],
    ['0.000', 0],
    ['-0.0', 0],
    ['5.2', 1],
    ['-0.01', -1],
  ] as const)('signOf(%s) = %d', (input, expected) => {
    expect(signOf(input as Decimal)).toBe(expected);
  });
});

describe('roundHalfUp (display only, half away from zero)', () => {
  it.each([
    ['57.8556', 2, '57.86'],
    ['57.8549', 2, '57.85'],
    ['57.845', 2, '57.85'],
    ['1.005', 2, '1.01'],
    ['2.675', 2, '2.68'],
    ['0.125', 2, '0.13'],
    ['10753.79', 0, '10754'],
    ['10753.5', 0, '10754'],
    ['10753.49', 0, '10753'],
    ['332.5', 0, '333'],
    ['999.995', 2, '1000.00'],
    ['9.5', 0, '10'],
    ['12', 2, '12.00'],
    ['12.3', 2, '12.30'],
    ['-57.8556', 2, '-57.86'],
    ['-0.005', 2, '-0.01'],
    ['-0.004', 2, '0.00'],
    ['-0.4', 0, '0'],
    ['123456789012345678.995', 2, '123456789012345679.00'],
  ] as const)('%s @%d → %s', (input, places, expected) => {
    expect(roundHalfUp(d(input), places)).toBe(expected);
  });

  it('rejects invalid places', () => {
    expect(() => roundHalfUp(d('1'), -1)).toThrow(RangeError);
    expect(() => roundHalfUp(d('1'), 1.5)).toThrow(RangeError);
  });
});

describe('formatters', () => {
  it.each([
    ['1903.0849', '$1,903.08'],
    ['57.8556', '$57.86'],
    ['0', '$0.00'],
    ['1234567.891', '$1,234,567.89'],
    ['-12.5', '-$12.50'],
    ['-0.001', '$0.00'],
  ])('formatUsd(%s) = %s', (input, expected) => {
    expect(formatUsd(d(input))).toBe(expected);
  });

  it.each([
    ['24740000', '24,740,000 ل.س'],
    ['10753.79', '10,754 ل.س'],
    ['7694', '7,694 ل.س'],
    ['-2250', '-2,250 ل.س'],
    ['0.4', '0 ل.س'],
  ])('formatSyp(%s) = %s', (input, expected) => {
    expect(formatSyp(d(input))).toBe(expected);
  });

  it('formats the remaining helpers', () => {
    expect(formatSypAmount(d('117800000'))).toBe('117,800,000');
    expect(formatRate(d('13000'))).toBe('13,000');
    expect(formatRate(d('133.50'))).toBe('133.5');
    expect(formatRate(d('133.456'))).toBe('133.46');
    expect(formatPercent(d('24.31'))).toBe('24%');
    expect(formatPercent(d('27.71'))).toBe('28%');
    expect(formatDecimal(d('1000'), 0)).toBe('1,000');
    expect(formatDecimal(d('999'), 0)).toBe('999');
  });
});

describe('schemas (API boundary)', () => {
  it('reads money from the exact JSON text, never a float', () => {
    const raw = parseJsonExact('{"usd": 57.8556, "syp": 10753.79}');
    expect(moneyPairSchema.parse(raw)).toEqual({ usd: '57.8556', syp: '10753.79' });
  });

  it('keeps digits a float would lose', () => {
    const raw = parseJsonExact('{"usd": 0.1000000000000000055511151231257827, "syp": 12345678901234567890}');
    expect(moneyPairSchema.parse(raw)).toEqual({
      usd: '0.1000000000000000055511151231257827',
      syp: '12345678901234567890',
    });
  });

  it('accepts decimal strings (BF-01)', () => {
    expect(decimalSchema.parse('57.86')).toBe('57.86');
    expect(decimalSchema.parse(new JsonNumber('1e2'))).toBe('100');
  });

  it.each([57.86, null, undefined, '1,000', 'abc', {}, true])('rejects %j', (value) => {
    expect(decimalSchema.safeParse(value).success).toBe(false);
  });

  it('rethrows unexpected errors', () => {
    const exploding = {
      get source(): string {
        throw new TypeError('boom');
      },
    };
    Object.setPrototypeOf(exploding, JsonNumber.prototype);
    expect(() => decimalSchema.parse(exploding)).toThrow(TypeError);
  });
});
