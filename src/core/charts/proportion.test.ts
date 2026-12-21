import { describe, expect, it } from 'vitest';
import { toDecimal } from '@/core/money';
import { layoutSegments } from './proportion';

describe('layoutSegments', () => {
  it('lays a single share out from the right edge', () => {
    expect(layoutSegments([{ percent: toDecimal('43.5') }])).toEqual([
      { percent: '43.5', x: 56.5, width: 43.5 },
    ]);
  });

  it('places segments right to left with a small gap between them', () => {
    const [a, b] = layoutSegments([{ percent: toDecimal('60') }, { percent: toDecimal('40') }]);
    expect(a?.x).toBeCloseTo(40.6);
    expect(a?.width).toBeCloseTo(59.4);
    expect(b?.x).toBeCloseTo(0.6);
    expect(b?.width).toBeCloseTo(39.4);
  });

  it('never gives a negative width', () => {
    expect(layoutSegments([{ percent: toDecimal('0') }, { percent: toDecimal('100') }])[0]?.width).toBe(0);
  });
});
