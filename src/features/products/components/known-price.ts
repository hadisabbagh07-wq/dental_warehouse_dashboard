import type { Product } from '../api/schemas';

type Pair = Product['prices']['first'];

/**
 * A product price as the dashboard may show it (v14): `null` when the server says it is not known
 * (listed in `missing_prices`, or `cost_missing`; its amount is 0 and must never be shown as 0),
 * `undefined` when the server did not send it (the cost outside the super admin's view).
 */
export function knownPrice(product: Product, slot: 'first' | 'second' | 'cost'): Pair | null | undefined {
  if (slot === 'cost') return product.cost_missing === true ? null : product.prices.cost;
  return product.missing_prices.includes(slot) ? null : product.prices[slot];
}

/** True when a price or the cost is not known yet. */
export const hasUnknownPrice = (product: Product) =>
  product.missing_prices.length > 0 || product.cost_missing === true;
