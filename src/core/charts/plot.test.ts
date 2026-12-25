import { describe, expect, it } from 'vitest';
import { rateAxisDomain } from './plot';

describe('rateAxisDomain', () => {
  it('pads by 15 % of the spread (1 % of the value when flat), whatever the size of the numbers', () => {
    const close = (actual: [number, number], expected: [number, number]) => {
      expect(actual[0]).toBeCloseTo(expected[0], 6);
      expect(actual[1]).toBeCloseTo(expected[1], 6);
    };
    close(rateAxisDomain([127, 133]), [126.1, 133.9]);
    close(rateAxisDomain([12400, 13000]), [12310, 13090]);
    close(rateAxisDomain([133, 133]), [131.67, 134.33]);
  });

  it('gives a flat line of zeros 1 on each side', () => {
    expect(rateAxisDomain([0, 0])).toEqual([-1, 1]);
  });
});
