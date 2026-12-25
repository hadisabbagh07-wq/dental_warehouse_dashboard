import { describe, expect, it } from 'vitest';
import { parseJsonExact } from '@/core/api/exact-json';
import { productSchema } from './schemas';

/** `POST /products` answer from the v14 collection: a product created without maker, barcode, text or photo. */
const V14_PRODUCT_WITHOUT_DETAILS = `{"id": 33, "name": "مطاط لاسكود", "product_code": "TST-NOPRICE", "manufacturer": null,
  "barcode": null, "description": null, "image_url": null, "images": [], "category_key": null,
  "category": {"id": 8, "key": null, "name": "حليب أطفال وأغذية", "parent": {"id": 7, "key": null, "name": "مستحضرات أطفال"}},
  "price_currency": "usd", "prices": {"cost": {"usd": 0.0, "syp": 0}, "first": {"usd": 12.0, "syp": 1600}, "second": {"usd": 0.0, "syp": 0}},
  "missing_prices": ["second"], "cost_missing": true, "first_max_discount_percent": null, "second_max_discount_percent": null,
  "min_prices": {"first": null, "second": null}, "stock_quantity": 10, "min_stock_alert": 0, "is_low_stock": false,
  "is_active": true, "created_at": "2026-12-24T18:55:12+00:00"}`;

describe('productSchema (v14)', () => {
  it('reads a product with null manufacturer, barcode, description and image_url', () => {
    const result = productSchema.safeParse(parseJsonExact(V14_PRODUCT_WITHOUT_DETAILS));
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.manufacturer).toBeNull();
    expect(result.data.barcode).toBeNull();
    expect(result.data.description).toBeNull();
    expect(result.data.image_url).toBeNull();
  });

  it('reads the v14 fields: unknown prices, cost_missing, max discounts and min prices', () => {
    const result = productSchema.safeParse(parseJsonExact(V14_PRODUCT_WITHOUT_DETAILS));
    if (!result.success) throw result.error;
    expect(result.data.missing_prices).toEqual(['second']);
    expect(result.data.cost_missing).toBe(true);
    expect(result.data.category_key).toBeNull();
    expect(result.data.price_currency).toBe('usd');
    expect(result.data.images).toEqual([]);
    expect(result.data.min_prices).toEqual({ first: null, second: null });
  });

  it('reads photos, a max discount and min prices as exact decimals (PATCH answer, v14)', () => {
    const json = V14_PRODUCT_WITHOUT_DETAILS.replace(
      '"images": []',
      '"images": [{"id": 9, "url": "https://x.test/a.jpg", "sort_order": 0, "is_primary": true}]',
    )
      .replace('"first_max_discount_percent": null', '"first_max_discount_percent": 7.5')
      .replace(
        '"min_prices": {"first": null, "second": null}',
        '"min_prices": {"first": {"usd": 9.85, "syp": 1309.5}, "second": null}',
      );
    const result = productSchema.safeParse(parseJsonExact(json));
    if (!result.success) throw result.error;
    expect(result.data.images).toEqual([
      { id: 9, url: 'https://x.test/a.jpg', sort_order: 0, is_primary: true },
    ]);
    expect(result.data.first_max_discount_percent).toBe('7.5');
    expect(result.data.min_prices.first).toEqual({ usd: '9.85', syp: '1309.5' });
  });

  it('ignores a missing_prices entry it does not know instead of failing', () => {
    const json = V14_PRODUCT_WITHOUT_DETAILS.replace(
      '"missing_prices": ["second"]',
      '"missing_prices": ["second", "third"]',
    );
    const result = productSchema.safeParse(parseJsonExact(json));
    if (!result.success) throw result.error;
    expect(result.data.missing_prices).toEqual(['second']);
  });

  it('accepts a worker-shaped product without cost and cost_missing', () => {
    const json = V14_PRODUCT_WITHOUT_DETAILS.replace('"cost": {"usd": 0.0, "syp": 0}, ', '').replace(
      '"cost_missing": true, ',
      '',
    );
    const result = productSchema.safeParse(parseJsonExact(json));
    if (!result.success) throw result.error;
    expect(result.data.prices.cost).toBeUndefined();
    expect(result.data.cost_missing).toBeUndefined();
  });
});
