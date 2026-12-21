import type { ApiClient } from '@/core/api';
import { categoryEndpoints } from '../api/endpoints';
import { categoryTreeSchema } from '../api/schemas';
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
}
