import { describe, expect, it } from 'vitest';
import { toDecimal } from '@/core/money';
import type { Product } from '../api/schemas';
import { hasUnknownPrice, knownPrice } from './known-price';

const pair = (usd: string, syp: string) => ({ usd: toDecimal(usd), syp: toDecimal(syp) });
const base = {
  prices: { first: pair('3', '39000'), second: pair('0', '0'), cost: pair('2', '26000') },
  missing_prices: ['second'],
  cost_missing: false,
} as unknown as Product;

describe('knownPrice (v14)', () => {
  it('returns null for a tier listed in missing_prices and the pair otherwise', () => {
    expect(knownPrice(base, 'second')).toBeNull();
    expect(knownPrice(base, 'first')).toEqual(pair('3', '39000'));
  });

  it('returns null for the cost when cost_missing, undefined when the cost was not sent', () => {
    expect(knownPrice(base, 'cost')).toEqual(pair('2', '26000'));
    expect(knownPrice({ ...base, cost_missing: true }, 'cost')).toBeNull();
    const workerView = {
      ...base,
      prices: { first: base.prices.first, second: base.prices.second },
    } as Product;
    expect(knownPrice({ ...workerView, cost_missing: undefined }, 'cost')).toBeUndefined();
  });

  it('says whether any price or the cost is unknown', () => {
    expect(hasUnknownPrice(base)).toBe(true);
    expect(hasUnknownPrice({ ...base, missing_prices: [] })).toBe(false);
    expect(hasUnknownPrice({ ...base, missing_prices: [], cost_missing: true })).toBe(true);
  });
});
