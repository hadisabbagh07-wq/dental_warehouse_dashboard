import type { ApiClient } from '@/core/api';
import { productEndpoints } from '../api/endpoints';
import { lowStockPageSchema, type ProductFilters, productPageSchema } from '../api/schemas';
import type { ProductsRepo } from './ProductsRepo';

/** Products page size (server pagination). */
export const PRODUCTS_PER_PAGE = 15;

/** Query params of `GET /products`. A subcategory wins over its main category key. */
export function productListParams(filters: ProductFilters): Record<string, string | number> {
  const params: Record<string, string | number> = { page: filters.page, per_page: PRODUCTS_PER_PAGE };
  if (filters.search.trim() !== '') params['search'] = filters.search.trim();
  if (filters.subcategoryId !== null) params['category_id'] = filters.subcategoryId;
  else if (filters.categoryKey !== '') params['category_key'] = filters.categoryKey;
  if (filters.manufacturer.trim() !== '') params['manufacturer'] = filters.manufacturer.trim();
  if (filters.lowStock) params['low_stock'] = 1;
  // Fake-only until BF-11 (the real API ignores it today).
  if (filters.active !== 'all') params['is_active'] = filters.active === 'active' ? 1 : 0;
  return params;
}

export class HttpProductsRepo implements ProductsRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  lowStock(limit: number, signal?: AbortSignal) {
    return this.#client.get(productEndpoints.list, {
      schema: lowStockPageSchema,
      params: { low_stock: 1, per_page: limit },
      ...(signal ? { signal } : {}),
    });
  }

  list(filters: ProductFilters, signal?: AbortSignal) {
    return this.#client.get(productEndpoints.list, {
      schema: productPageSchema,
      params: productListParams(filters),
      ...(signal ? { signal } : {}),
    });
  }
}
