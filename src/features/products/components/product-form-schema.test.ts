import { describe, expect, it } from 'vitest';
import { toDecimal } from '@/core/money';
import type { Product } from '../api/schemas';
import {
  emptyProductForm,
  formToPatch,
  formToRequest,
  productFormSchema,
  productToForm,
  unknownFields,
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
  reserved_quantity: 0,
  min_stock_alert: 30,
  is_low_stock: true,
  is_active: true,
  created_at: '2026-06-01T08:00:00+00:00',
  units: [],
  stock_breakdown: [],
  recognition_texts: [],
  warnings: [],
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
    const request = formToRequest(schema.parse({ ...valid, subcategory_id: '22' }));
    expect(request).toMatchObject({ category_id: 22, initial_stock: '0', min_stock_alert: '0' });
    expect(request).not.toHaveProperty('is_active');
  });

  it('prefills the edit form with the server strings, main and sub split', () => {
    expect(productToForm(product)).toMatchObject({
      main_category_id: '4',
      subcategory_id: '22',
      first_price: '3.1',
      cost_price: '2.3456',
      price_currency: 'usd',
      min_stock_alert: '30',
      description: '',
      first_max_discount_percent: '',
    });
    const main = { ...product, category: { id: 2, key: 'labs', name: 'مخابر', parent: null } };
    expect(productToForm(main)).toMatchObject({ main_category_id: '2', subcategory_id: '' });
  });

  it('prefills a SYP-priced product in SYP, the cost too (v14)', () => {
    const syp: Product = { ...product, price_currency: 'syp' };
    expect(productToForm(syp)).toMatchObject({
      price_currency: 'syp',
      first_price: '40300',
      second_price: '49400',
      cost_price: '30500',
    });
  });

  describe('PATCH body (v14): only what changed', () => {
    const edit = (changes: Partial<typeof valid>, from: Product = product) =>
      formToPatch(
        productFormSchema({ first: 'a', second: 'b', cost: 'c' }, unknownFields(from)).parse({
          ...productToForm(from),
          ...changes,
        }),
        from,
      );

    it('sends nothing when nothing changed', () => {
      expect(edit({})).toEqual({});
    });

    it('sends only the changed fields; the main category alone when the subcategory is cleared', () => {
      expect(edit({ name: 'كمامات', subcategory_id: '', is_active: false })).toEqual({
        name: 'كمامات',
        category_id: 4,
        is_active: false,
      });
    });

    it('sends a changed price with its currency, as typed', () => {
      expect(edit({ first_price: '3.25' })).toEqual({ first_price: '3.25', price_currency: 'usd' });
    });

    it('switching the currency with the shown server amounts sends the currency only', () => {
      expect(edit({ ...productToForm(product, 'syp') })).toEqual({ price_currency: 'syp' });
    });

    it('switching the currency and typing a price sends the price in that currency', () => {
      expect(edit({ ...productToForm(product, 'syp'), second_price: '50000' })).toEqual({
        price_currency: 'syp',
        second_price: '50000',
      });
    });

    it('description and max discounts: typed text, empty = null', () => {
      expect(
        edit({
          description: ' للرضّع ',
          first_max_discount_percent: '10',
          second_max_discount_percent: '٧٫٥',
        }),
      ).toEqual({
        description: 'للرضّع',
        first_max_discount_percent: '10',
        second_max_discount_percent: '7.5',
      });
      const limited: Product = {
        ...product,
        description: 'قديم',
        first_max_discount_percent: toDecimal('10'),
      };
      expect(edit({ description: '', first_max_discount_percent: '' }, limited)).toEqual({
        description: null,
        first_max_discount_percent: null,
      });
    });

    it('max discount is 0–100 with up to 2 decimals', () => {
      const s = productFormSchema({ first: 'a', second: 'b', cost: 'c' });
      for (const ok of ['0', '100', '99.99', '100.00', '']) {
        expect(s.safeParse({ ...valid, first_max_discount_percent: ok }).success).toBe(true);
      }
      for (const bad of ['101', '100.5', '-1', '1.234', 'x']) {
        expect(s.safeParse({ ...valid, first_max_discount_percent: bad }).success).toBe(false);
      }
    });
  });

  it('never turns an unknown price into "0"; it may stay empty and is not sent (v14)', () => {
    const unknown: Product = {
      ...product,
      manufacturer: null,
      prices: { first: product.prices.first, second: pair('0', '0'), cost: pair('0', '0') },
      missing_prices: ['second'],
      cost_missing: true,
    };
    expect(productToForm(unknown)).toMatchObject({ first_price: '3.1', second_price: '', cost_price: '' });
    expect(unknownFields(unknown)).toEqual(['manufacturer', 'cost_price', 'second_price']);
    const s = productFormSchema({ first: 'a', second: 'b', cost: 'c' }, unknownFields(unknown));
    const values = s.parse({ ...productToForm(unknown), is_active: false });
    expect(formToPatch(values, unknown)).toEqual({ is_active: false });
    expect(formToPatch({ ...values, second_price: '4' }, unknown)).toEqual({
      is_active: false,
      second_price: '4',
      price_currency: 'usd',
    });
  });
});
