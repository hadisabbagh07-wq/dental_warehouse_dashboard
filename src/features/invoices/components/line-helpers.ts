import { priceName } from '@/core/pricing';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import type { InvoiceItem } from '../api/schemas';

/** A whole count typed by the user (Arabic digits accepted), or null. Not money. */
export function typedCount(text: string): number | null {
  const value = normaliseTypedNumber(text);
  return /^\d{1,6}$/.test(value) ? Number.parseInt(value, 10) : null;
}

/** The line's price name (core/pricing) only when the server sends both target fields ([10], [8]). */
export function linePriceName(item: Pick<InvoiceItem, 'price_tier' | 'category_key'>): string | null {
  const tier = item.price_tier;
  if ((tier !== 'first' && tier !== 'second') || item.category_key == null) return null;
  return priceName(item.category_key, tier);
}
