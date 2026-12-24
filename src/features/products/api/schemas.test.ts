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
});
