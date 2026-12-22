import type { ApiClient } from '@/core/api';
import { z } from 'zod';
import { productEndpoints } from '../api/endpoints';
import {
  lowStockPageSchema,
  type ProductFilters,
  productPageSchema,
  type ProductRequest,
  productRequestSchema,
  productSchema,
} from '../api/schemas';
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

function toFormData(request: ProductRequest, image: File | null, method?: 'PUT'): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(productRequestSchema.parse(request))) {
    if (value === undefined) continue;
    form.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  if (image) form.append('image', image);
  if (method) form.append('_method', method);
  return form;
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

  get(id: number, signal?: AbortSignal) {
    return this.#client.get(productEndpoints.one(id), {
      schema: productSchema,
      ...(signal ? { signal } : {}),
    });
  }

  byCode(code: string, signal?: AbortSignal) {
    return this.#client.get(productEndpoints.byCode(code), {
      schema: productSchema,
      ...(signal ? { signal } : {}),
    });
  }

  create(request: ProductRequest, image: File | null) {
    return this.#client.postWithMessage(productEndpoints.create, {
      schema: productSchema,
      body: toFormData(request, image),
    });
  }

  update(id: number, request: ProductRequest, image: File | null) {
    return image
      ? this.#client.postWithMessage(productEndpoints.one(id), {
          schema: productSchema,
          body: toFormData(request, image, 'PUT'),
        })
      : this.#client.putWithMessage(productEndpoints.one(id), {
          schema: productSchema,
          body: productRequestSchema.parse(request),
        });
  }

  remove(id: number) {
    return this.#client.deleteWithMessage(productEndpoints.one(id), { schema: z.null() });
  }
}
