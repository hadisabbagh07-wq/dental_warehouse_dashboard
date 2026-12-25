import { describe, expect, it } from 'vitest';
import { toDecimal } from '@/core/money';
import type { Product } from '../api/schemas';
import {
  activeToggleRequest,
  emptyProductForm,
  formToRequest,
  productFormSchema,
  productToForm,
} from './product-form-schema';

const schema = productFormSchema({ first: 'طبيب', second: 'طالب', cost: 'سعر التكلفة' });
const pair = (usd: string, syp: string) => ({ usd: toDecimal(usd), syp: toDecimal(syp) });

const product: Product = {
  id: 7,
  name: 'كمامات جراحية',
  product_code: 'PH-203',
  manufacturer: 'ميديكال',
  barcode: null,
  description: null,
  image_url: null,
  images: [],
  category_key: 'pharmacists',
  category: { id: 22, key: null, name: 'مستهلكات', parent: { id: 4, key: 'pharmacists', name: 'صيادلة' } },
  price_currency: 'usd',
  prices: { first: pair('3.1', '40300'), second: pair('3.8', '49400'), cost: pair('2.3456', '30500') },
  missing_prices: [],
  cost_missing: false,
  first_max_discount_percent: null,
  second_max_discount_percent: null,
  min_prices: { first: null, second: null },
  stock_quantity: 9,
  min_stock_alert: 30,
  is_low_stock: true,
  is_active: true,
  created_at: '2026-06-01T08:00:00+00:00',
};

const valid = {
  ...emptyProductForm,
  name: ' شاش ',
  manufacturer: 'ميديكال',
  main_category_id: '4',
  cost_price: '1,200.5',
  first_price: '١٫٢٥',
  second_price: '2',
};

describe('product form schema', () => {
  it('keeps prices as the exact decimal text (Arabic digits and separators normalised)', () => {
    const out = schema.parse(valid);
    expect(out).toMatchObject({ name: 'شاش', cost_price: '1200.5', first_price: '1.25', second_price: '2' });
  });

  it('names the price in its error message', () => {
    const result = schema.safeParse({ ...valid, first_price: '', second_price: '1.23456' });
    expect(result.success).toBe(false);
    const messages = result.error?.issues.map((i) => i.message);
    expect(messages).toContain('أدخل طبيب.');
    expect(messages).toContain('أدخل رقماً موجباً، مثل 12 أو 12.50.');
  });

  it('rejects whole numbers with decimals for stock fields', () => {
    expect(schema.safeParse({ ...valid, min_stock_alert: '2.5' }).success).toBe(false);
  });

  it('builds the create body: subcategory wins, empty stock fields become 0', () => {
    const request = formToRequest(schema.parse({ ...valid, subcategory_id: '22' }), 'create');
    expect(request).toMatchObject({ category_id: 22, initial_stock: '0', min_stock_alert: '0' });
    expect(request).not.toHaveProperty('is_active');
  });

  it('builds the edit body with is_active and the main category when no subcategory', () => {
    const request = formToRequest(schema.parse({ ...valid, is_active: false }), 'edit');
    expect(request).toMatchObject({ category_id: 4, is_active: false });
    expect(request).not.toHaveProperty('initial_stock');
  });

  it('prefills the edit form with the server strings, main and sub split', () => {
    expect(productToForm(product)).toMatchObject({
      main_category_id: '4',
      subcategory_id: '22',
      first_price: '3.1',
      cost_price: '2.3456',
      price_currency: 'usd',
      min_stock_alert: '30',
    });
    const main = { ...product, category: { id: 2, key: 'labs', name: 'مخابر', parent: null } };
    expect(productToForm(main)).toMatchObject({ main_category_id: '2', subcategory_id: '' });
  });

  it('toggles active by sending back every field unchanged', () => {
    expect(activeToggleRequest(product, false)).toEqual({
      name: 'كمامات جراحية',
      product_code: 'PH-203',
      manufacturer: 'ميديكال',
      barcode: '',
      category_id: 22,
      price_currency: 'usd',
      cost_price: '2.3456',
      first_price: '3.1',
      second_price: '3.8',
      min_stock_alert: '30',
      is_active: false,
    });
    const withoutCost = { first: product.prices.first, second: product.prices.second };
    expect(activeToggleRequest({ ...product, prices: withoutCost }, true)).toBeNull();
  });

  it('never turns an unknown price into "0" (v14 missing_prices / cost_missing)', () => {
    const unknown: Product = {
      ...product,
      prices: { first: product.prices.first, second: pair('0', '0'), cost: pair('0', '0') },
      missing_prices: ['second'],
      cost_missing: true,
    };
    expect(productToForm(unknown)).toMatchObject({ first_price: '3.1', second_price: '', cost_price: '' });
    // PUT would send the 0 back as a price: activation waits for the PATCH (PR C).
    expect(activeToggleRequest(unknown, false)).toBeNull();
    expect(activeToggleRequest({ ...product, missing_prices: ['first'] }, false)).toBeNull();
  });
});
