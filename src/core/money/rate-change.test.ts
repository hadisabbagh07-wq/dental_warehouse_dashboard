import { describe, expect, it } from 'vitest';
import { toDecimal } from './decimal';
import { rateChange } from './rate-change';

const change = (current: string, next: string) => rateChange(toDecimal(current), toDecimal(next));

describe('rateChange (typo guard, > 10% warns)', () => {
  it.each([
    ['10000', '10999', 'up', '9.99', false],
    ['10000', '9001', 'down', '9.99', false],
    ['10000', '11000', 'up', '10', false],
    ['10000', '9000', 'down', '10', false],
    ['10000', '11001', 'up', '10.01', true],
    ['10000', '8999', 'down', '10.01', true],
    ['13500', '1350', 'down', '90', true],
    ['1350', '13500', 'up', '900', true],
    ['13000', '13000.00', 'same', '0', false],
    ['13000', '13250', 'up', '1.92', false],
    ['13000.5', '13000', 'down', '0', false],
    // The new pound (~133): small numbers, same 10 % rule.
    ['133', '140', 'up', '5.26', false],
    ['133', '146.3', 'up', '10', false],
    ['133', '150', 'up', '12.78', true],
    ['133', '119', 'down', '10.53', true],
  ] as const)('%s → %s: %s %s%% (warn: %s)', (current, next, direction, percent, large) => {
    expect(change(current, next)).toEqual({ direction, percent, large });
  });

  it('is exact at the threshold with decimals (no floating point)', () => {
    expect(change('100.10', '110.11').large).toBe(false);
    expect(change('100.10', '110.12').large).toBe(true);
  });

  it('treats a zero current rate as a large change', () => {
    expect(change('0', '13000')).toEqual({ direction: 'up', percent: '0', large: true });
  });
});
