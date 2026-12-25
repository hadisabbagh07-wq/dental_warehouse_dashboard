/**
 * Price names (Postman v12 + Saleh's Phase 0d rules). The ONE table of selling-price labels:
 * every page that names `prices.first` / `prices.second` asks this module. The seller picks
 * the price on each line; nothing is derived from the customer (Saleh, 22 Dec 2026). Framework-free; the server stays the authority for every amount.
 */

/** The six fixed main categories (`category.key`); subcategories have `key: null`. */
export const MAIN_CATEGORY_KEYS = [
  'human',
  'labs',
  'dental',
  'pharmacists',
  'braces',
  'medical_devices',
] as const;

export type MainCategoryKey = (typeof MAIN_CATEGORY_KEYS)[number];
export type PriceTier = 'first' | 'second';

export interface PriceNames {
  first: string;
  second: string;
}

const NAMES: Record<MainCategoryKey, PriceNames> = {
  human: { first: 'طبيب', second: 'عموم' },
  dental: { first: 'طبيب', second: 'طالب' },
  labs: { first: 'طبيب', second: 'عموم' },
  pharmacists: { first: 'صيدلي', second: 'عموم' },
  braces: { first: 'صيدلي', second: 'عموم' },
  medical_devices: { first: 'صيدلي', second: 'عموم' },
};

/** For a missing or unknown key. Never "السعر الأول/الثاني". */
export const GENERIC_PRICE_NAMES: PriceNames = { first: 'سعر 1', second: 'سعر 2' };

/** `prices.cost`: always this name, never "جملة". */
export const COST_PRICE_NAME = 'سعر التكلفة';

export function isMainCategoryKey(key: unknown): key is MainCategoryKey {
  return typeof key === 'string' && (MAIN_CATEGORY_KEYS as readonly string[]).includes(key);
}

/** Names of the two selling prices for a main category key (a subcategory uses its parent's key). */
export function priceNames(key: string | null | undefined): PriceNames {
  return isMainCategoryKey(key) ? NAMES[key] : GENERIC_PRICE_NAMES;
}

/** Name of one tier, e.g. `priceName('dental', 'second')` → "طالب". */
export function priceName(key: string | null | undefined, tier: PriceTier): string {
  return priceNames(key)[tier];
}

/** The main key of a category as the API sends it: its own key, or its parent's for a subcategory. */
export function mainCategoryKey(category: {
  key?: string | null;
  parent?: { key?: string | null } | null;
}): string | null {
  return category.key ?? category.parent?.key ?? null;
}

/** The two labels a category carries (v14 `first_price_label` / `second_price_label`). */
export interface PriceLabels {
  first_price_label?: string | null;
  second_price_label?: string | null;
}

/**
 * v14: the server's labels win (each one on its own); the key table is only the fallback when a
 * label is missing or empty (PR H). A new main category has `key: null` and only its labels.
 */
export function resolvePriceNames(
  labels: PriceLabels | null | undefined,
  key: string | null | undefined,
): PriceNames {
  const fallback = priceNames(key);
  const first = labels?.first_price_label?.trim() ?? '';
  const second = labels?.second_price_label?.trim() ?? '';
  return { first: first === '' ? fallback.first : first, second: second === '' ? fallback.second : second };
}
