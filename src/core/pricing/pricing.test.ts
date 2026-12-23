import { describe, expect, it } from 'vitest';
import {
  COST_PRICE_NAME,
  GENERIC_PRICE_NAMES,
  isMainCategoryKey,
  MAIN_CATEGORY_KEYS,
  mainCategoryKey,
  priceName,
  priceNames,
} from './index';

describe('core/pricing', () => {
  it('has exactly the six v12 main category keys', () => {
    expect(MAIN_CATEGORY_KEYS).toEqual([
      'human',
      'labs',
      'dental',
      'pharmacists',
      'braces',
      'medical_devices',
    ]);
  });

  it.each([
    ['human', 'طبيب', 'عموم'],
    ['dental', 'طبيب', 'طالب'],
    ['labs', 'طبيب', 'عموم'],
    ['pharmacists', 'صيدلي', 'عموم'],
    ['braces', 'صيدلي', 'عموم'],
    ['medical_devices', 'صيدلي', 'عموم'],
  ])('names the two prices of %s', (key, first, second) => {
    expect(priceNames(key)).toEqual({ first, second });
    expect(priceName(key, 'first')).toBe(first);
    expect(priceName(key, 'second')).toBe(second);
  });

  it.each([null, undefined, '', 'pharmacy', 'DENTAL', 'lab'])('uses generic names for %s', (key) => {
    expect(priceNames(key)).toEqual(GENERIC_PRICE_NAMES);
    expect(priceName(key, 'first')).toBe('سعر 1');
    expect(priceName(key, 'second')).toBe('سعر 2');
  });

  it('never uses "السعر الأول/الثاني", and calls the cost "سعر التكلفة"', () => {
    const all = [...MAIN_CATEGORY_KEYS.map((k) => priceNames(k)), GENERIC_PRICE_NAMES].flatMap((n) => [
      n.first,
      n.second,
    ]);
    expect(all.some((name) => name.includes('السعر الأول') || name.includes('السعر الثاني'))).toBe(false);
    expect(COST_PRICE_NAME).toBe('سعر التكلفة');
  });

  it('checks keys', () => {
    expect(isMainCategoryKey('braces')).toBe(true);
    expect(isMainCategoryKey('x')).toBe(false);
    expect(isMainCategoryKey(3)).toBe(false);
  });

  it('takes the main key from the category or its parent', () => {
    expect(mainCategoryKey({ key: 'labs', parent: null })).toBe('labs');
    expect(mainCategoryKey({ key: null, parent: { key: 'dental' } })).toBe('dental');
    expect(mainCategoryKey({ key: null, parent: null })).toBeNull();
    expect(mainCategoryKey({})).toBeNull();
  });
});
