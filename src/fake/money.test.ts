import { describe, expect, it } from 'vitest';
import { cents, marginPercent, raw, stringifyWithRawNumbers, toAmount, usdToSyp } from './money';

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
});
