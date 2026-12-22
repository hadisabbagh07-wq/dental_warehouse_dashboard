import type { Decimal } from './decimal';

/**
 * Typo guard for "تعديل السعر" (Saleh, 2026-12-22): how far the new exchange rate is from the
 * current one. Exact (bigint on the decimal text, never floats). It only decides whether to show
 * a warning; it never blocks the change and never touches a money amount.
 */
export interface RateChange {
  direction: 'up' | 'down' | 'same';
  /** |new − current| / current, in percent, half-up to 2 decimals, trailing zeros removed: "10.01", "90". */
  percent: string;
  /** Strictly more than `threshold` percent away. */
  large: boolean;
}

/** "13000.5" → 1300050n with scale 2 (both values share the larger scale). */
function scaled(value: string, scale: number): bigint {
  const [int = '0', frac = ''] = value.replace(/^-/, '').split('.');
  return BigInt(int + frac.padEnd(scale, '0'));
}

const fractionDigits = (value: string) => value.split('.')[1]?.length ?? 0;

export function rateChange(current: Decimal, next: Decimal, threshold = 10): RateChange {
  const scale = Math.max(fractionDigits(current), fractionDigits(next));
  const from = scaled(current, scale);
  const to = scaled(next, scale);
  if (from === 0n) return { direction: to === 0n ? 'same' : 'up', percent: '0', large: to !== 0n };
  const diff = to > from ? to - from : from - to;
  // Percent in hundredths, half-up: diff * 100 * 100 / from.
  const hundredths = (diff * 20000n + from) / (2n * from);
  const whole = hundredths / 100n;
  const cents = (hundredths % 100n).toString().padStart(2, '0').replace(/0+$/, '');
  return {
    direction: to > from ? 'up' : to < from ? 'down' : 'same',
    percent: cents === '' ? whole.toString() : `${whole.toString()}.${cents}`,
    large: diff * 100n > from * BigInt(threshold),
  };
}
