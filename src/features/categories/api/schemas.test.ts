import { describe, expect, it } from 'vitest';
import { parseJsonExact } from '@/core/api/exact-json';
import { categorySchema } from './schemas';

/** `PUT /categories/{id}` answer from the v14 collection: a subcategory carries its main's price names. */
const V14_SUBCATEGORY = `{"id": 8, "key": null, "name": "حليب أطفال وأغذية", "type": "subcategory", "parent_id": 7,
  "parent": {"id": 7, "key": null, "name": "مستحضرات أطفال"}, "description": null, "first_price_label": "صيدلي",
  "second_price_label": "عموم", "sort_order": 1, "is_active": true, "products_count": 0, "subcategories": [],
  "created_at": "2026-12-24T18:55:12+00:00"}`;

describe('categorySchema (v14)', () => {
  it('reads both price names', () => {
    const result = categorySchema.safeParse(parseJsonExact(V14_SUBCATEGORY));
    if (!result.success) throw result.error;
    expect(result.data.first_price_label).toBe('صيدلي');
    expect(result.data.second_price_label).toBe('عموم');
  });
});
