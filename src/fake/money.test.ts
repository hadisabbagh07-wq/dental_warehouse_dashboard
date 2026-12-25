import { describe, expect, it } from 'vitest';
import {
  cents,
  marginPercent,
  raw,
  stringifyWithRawNumbers,
  toAmount,
  usdToSyp,
  minorHalfUp,
  sypToUsdCents,
} from './money';

describe('fake money (bigint minor units)', () => {
  it('parses and prints amounts exactly', () => {
    expect(cents('1903.08')).toBe(190308n);
    expect(cents('-3.5')).toBe(-350n);
    expect(cents('12')).toBe(1200n);
    expect(toAmount(190308n)).toBe('1903.08');
    expect(toAmount(-350n)).toBe('-3.50');
    expect(() => cents('1.234')).toThrow();
  });

  it('converts and computes margins like the server', () => {
    expect(usdToSyp(32692n, 13000n)).toBe(424996000n);
    // v14: SYP is rounded to the nearest 10 pounds, 5 and above goes up.
    expect(usdToSyp(900n, 133n)).toBe(120000n); // $9.00 → 1,197 → 1,200
    expect(usdToSyp(240n, 133n)).toBe(32000n); // $2.40 → 319.20 → 320
    expect(usdToSyp(3420n, 133n)).toBe(455000n); // $34.20 → 4,548.60 → 4,550
    expect(usdToSyp(500n, 1n)).toBe(1000n); // 5 → 10 (half-up)
    expect(usdToSyp(400n, 1n)).toBe(0n); // 4 → 0
    expect(usdToSyp(-900n, 133n)).toBe(-120000n);
    expect(marginPercent(190308n, 906154n)).toBe('21.00');
    expect(marginPercent(1n, 3n)).toBe('33.33');
    expect(marginPercent(2n, 3n)).toBe('66.67');
    expect(marginPercent(-1n, 3n)).toBe('-33.33');
    expect(marginPercent(1n, 0n)).toBeNull();
  });

  it('writes raw numbers as bare JSON number literals', () => {
    expect(stringifyWithRawNumbers({ usd: raw('0.10'), n: [raw('-12.50')] })).toBe(
      '{"usd":0.10,"n":[-12.50]}',
    );
  });

  it('rounds typed prices half-up to cents and converts SYP back to USD', () => {
    expect(minorHalfUp('9.1234')).toBe(912n);
    expect(minorHalfUp('9.125')).toBe(913n);
    expect(minorHalfUp('12')).toBe(1200n);
    expect(sypToUsdCents(minorHalfUp('130000'), 13_000n)).toBe(1000n);
    expect(sypToUsdCents(minorHalfUp('186'), 13_000n)).toBe(1n);
  });
});
