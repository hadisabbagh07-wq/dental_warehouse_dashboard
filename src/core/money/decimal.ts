/**
 * `Decimal`: an exact decimal number kept as its canonical text, e.g. "57.8556", "-3", "0.10".
 * No arithmetic is ever done on it in the app; it is only formatted (CLAUDE.md, Money).
 */

declare const decimalBrand: unique symbol;
export type Decimal = string & { readonly [decimalBrand]: true };

const PLAIN = /^-?\d+(\.\d+)?$/;
/** Exponents beyond this are not money; expanding them would build huge strings ("1e-999999999"). */
export const MAX_EXPONENT = 64;
const JSON_NUMBER = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/;

export class InvalidDecimalError extends Error {
  constructor(input: string) {
    super(`Not a decimal number: "${input}"`);
    this.name = 'InvalidDecimalError';
  }
}

/** Removes leading zeros of the integer part ("007" → "7", "0" stays). */
function trimIntegerZeros(digits: string): string {
  const trimmed = digits.replace(/^0+/, '');
  return trimmed === '' ? '0' : trimmed;
}

/**
 * Converts the text of a JSON number (or a plain decimal string) to a canonical `Decimal`.
 * Exponents are expanded with string operations ("1.5e3" → "1500", "2E-3" → "0.002").
 * Trailing fractional zeros are kept: they carry no value but are harmless for display.
 */
export function toDecimal(input: string): Decimal {
  const match = JSON_NUMBER.exec(input.trim());
  if (!match) throw new InvalidDecimalError(input);
  const [, sign = '', intPart = '0', fracPart = '', expPart] = match;

  let int = intPart;
  let frac = fracPart;
  if (expPart !== undefined) {
    const exp = Number.parseInt(expPart, 10);
    if (!(Math.abs(exp) <= MAX_EXPONENT)) throw new InvalidDecimalError(input);
    const digits = int + frac;
    const point = int.length + exp;
    if (point <= 0) {
      int = '0';
      frac = '0'.repeat(-point) + digits;
    } else if (point >= digits.length) {
      int = digits + '0'.repeat(point - digits.length);
      frac = '';
    } else {
      int = digits.slice(0, point);
      frac = digits.slice(point);
    }
  }

  int = trimIntegerZeros(int);
  const isZero = /^0*$/.test(int + frac);
  const text = `${isZero ? '' : sign}${int}${frac === '' ? '' : `.${frac}`}`;
  return text as Decimal;
}

/** True only for canonical decimal text, exactly as `toDecimal` produces it ("7", not "007" or "-0"). */
export function isDecimal(value: unknown): value is Decimal {
  return typeof value === 'string' && PLAIN.test(value) && toDecimal(value) === value;
}

/** Sign of a decimal without arithmetic: -1, 0 or 1. For colouring (e.g. negative balance). */
export function signOf(value: Decimal): -1 | 0 | 1 {
  if (/^-?0*(\.0*)?$/.test(value)) return 0;
  return value.startsWith('-') ? -1 : 1;
}
