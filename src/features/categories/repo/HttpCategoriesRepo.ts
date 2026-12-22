import { z } from 'zod';
import type { ApiClient } from '@/core/api';
import { categoryEndpoints } from '../api/endpoints';
import {
  type CategoryUpdateRequest,
  categorySchema,
  categoryTreeSchema,
  categoryUpdateSchema,
  type SubcategoryCreateRequest,
  subcategoryCreateSchema,
} from '../api/schemas';
import type { CategoriesRepo } from './CategoriesRepo';

export class HttpCategoriesRepo implements CategoriesRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  tree(signal?: AbortSignal) {
    return this.#client.get(categoryEndpoints.list, {
      schema: categoryTreeSchema,
      params: { tree: 1 },
      ...(signal ? { signal } : {}),
    });
  }

  create(request: SubcategoryCreateRequest) {
    return this.#client.postWithMessage(categoryEndpoints.create, {
      schema: categorySchema,
      body: subcategoryCreateSchema.parse(request),
    });
  }

  update(id: number, request: CategoryUpdateRequest) {
    return this.#client.putWithMessage(categoryEndpoints.one(id), {
      schema: categorySchema,
      body: categoryUpdateSchema.parse(request),
    });
  }

  remove(id: number) {
    return this.#client.deleteWithMessage(categoryEndpoints.one(id), { schema: z.null() });
  }
}
