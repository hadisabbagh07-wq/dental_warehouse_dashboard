import { afterEach, describe, expect, it } from 'vitest';
import { capabilities } from '@/app/capabilities';
import { productListParams } from '../repo/HttpProductsRepo';
import { categoryPath } from './category-path';
import { hasActiveFilters, parseProductFilters } from './product-filters-state';

describe('products filters', () => {
  afterEach(() => {
    capabilities.productStatusFilter = false;
  });

  it('ignores the status in the URL while the real API has no such filter (BF-11)', () => {
    capabilities.productStatusFilter = false;
    expect(parseProductFilters(new URLSearchParams('active=inactive')).active).toBe('all');
    capabilities.productStatusFilter = true;
    expect(parseProductFilters(new URLSearchParams('active=inactive')).active).toBe('inactive');
  });

  it('reads the URL, ignoring bad values', () => {
    const filters = parseProductFilters(new URLSearchParams('page=x&sub=-1&active=maybe&key=dental&low=1'));
    expect(filters).toEqual({
      page: 1,
      search: '',
      categoryKey: 'dental',
      subcategoryId: null,
      manufacturer: '',
      lowStock: true,
      active: 'all',
      needs: '',
    });
    expect(hasActiveFilters(filters)).toBe(true);
    expect(hasActiveFilters(parseProductFilters(new URLSearchParams('page=3')))).toBe(false);
  });

  it('turns filters into GET /products params (subcategory wins over the key)', () => {
    capabilities.productStatusFilter = true;
    const filters = parseProductFilters(
      new URLSearchParams('q= فيلتك &key=dental&sub=11&maker=3M&low=1&active=inactive&page=2'),
    );
    expect(productListParams(filters)).toEqual({
      page: 2,
      per_page: 15,
      search: 'فيلتك',
      category_id: 11,
      manufacturer: '3M',
      low_stock: 1,
      is_active: 0,
    });
    expect(productListParams(parseProductFilters(new URLSearchParams('key=labs')))).toEqual({
      page: 1,
      per_page: 15,
      category_key: 'labs',
    });
  });

  it('writes the category path main › sub', () => {
    expect(
      categoryPath({ id: 11, key: null, name: 'حشوات', parent: { id: 3, key: 'dental', name: 'أسنان' } }),
    ).toBe('أسنان › حشوات');
    expect(categoryPath({ id: 2, key: 'labs', name: 'مخابر', parent: null })).toBe('مخابر');
  });
});
