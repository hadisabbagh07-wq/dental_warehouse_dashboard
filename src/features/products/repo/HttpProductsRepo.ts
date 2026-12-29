import type { ApiClient } from '@/core/api';
import { z } from 'zod';
import { productEndpoints } from '../api/endpoints';
import {
  lowStockPageSchema,
  needsCompletionCountsSchema,
  type ProductFilters,
  productPageSchema,
  type ProductBulkMove,
  productBulkMoveResultSchema,
  productBulkMoveSchema,
  type ProductImagesArrange,
  productImagesArrangeSchema,
  type ProductPatch,
  productPatchSchema,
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
  // v15 (BF-44); the state holds it only while capabilities.needsCompletion is on.
  if (filters.needs !== '') {
    params['needs_completion'] = 1;
    if (filters.needs !== 'any') params['reason'] = filters.needs;
  }
  return params;
}

/** Query params of `GET /products/needs-completion/counts`: the list filters, no page or reason. */
export function needsCountsParams(filters: ProductFilters): Record<string, string | number> {
  const params = productListParams({ ...filters, needs: '' });
  delete params['page'];
  delete params['per_page'];
  return params;
}

type FormValue = string | number | boolean | null | undefined;

function toFormData(
  fields: Record<string, FormValue | readonly string[] | readonly Record<string, FormValue>[]>,
  images: readonly File[],
  method?: 'PATCH',
): FormData {
  const form = new FormData();
  // Multipart has no null: an empty value clears the field (Laravel's ConvertEmptyStringsToNull).
  const text = (value: Exclude<FormValue, undefined>) =>
    typeof value === 'boolean' ? (value ? '1' : '0') : value === null ? '' : String(value);
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      // Laravel's nested array fields: units[0][unit_id]=4 (v15 units).
      value.forEach((row: string | Record<string, FormValue>, index) => {
        // A list of texts: recognition_texts[0]=REF 6020A2.
        if (typeof row === 'string') {
          form.append(`${key}[${String(index)}]`, row);
          return;
        }
        for (const [field, cell] of Object.entries(row)) {
          if (cell !== undefined) form.append(`${key}[${String(index)}][${field}]`, text(cell));
        }
      });
      continue;
    }
    form.append(key, text(value as Exclude<FormValue, undefined>));
  }
  for (const file of images) form.append('images[]', file);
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

  needsCompletionCounts(filters: ProductFilters, signal?: AbortSignal) {
    return this.#client.get(productEndpoints.needsCompletionCounts, {
      schema: needsCompletionCountsSchema,
      params: needsCountsParams(filters),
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

  create(request: ProductRequest, images: readonly File[]) {
    return this.#client.postWithMessage(productEndpoints.create, {
      schema: productSchema,
      body: toFormData(productRequestSchema.parse(request), images),
    });
  }

  update(id: number, patch: ProductPatch) {
    return this.#client.patchWithMessage(productEndpoints.one(id), {
      schema: productSchema,
      body: productPatchSchema.parse(patch),
    });
  }

  bulkMove(body: ProductBulkMove) {
    return this.#client.patchWithMessage(productEndpoints.bulk, {
      schema: productBulkMoveResultSchema,
      body: productBulkMoveSchema.parse(body),
    });
  }

  addImages(id: number, files: readonly File[]) {
    return this.#client.postWithMessage(productEndpoints.one(id), {
      schema: productSchema,
      body: toFormData({}, files, 'PATCH'),
    });
  }

  arrangeImages(id: number, body: ProductImagesArrange) {
    return this.#client.patchWithMessage(productEndpoints.images(id), {
      schema: productSchema,
      body: productImagesArrangeSchema.parse(body),
    });
  }

  removeImage(id: number, imageId: number) {
    return this.#client.deleteWithMessage(productEndpoints.image(id, imageId), { schema: productSchema });
  }

  remove(id: number) {
    return this.#client.deleteWithMessage(productEndpoints.one(id), { schema: z.null() });
  }
}
