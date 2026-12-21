import type { ApiClient } from '@/core/api';
import { productEndpoints } from '../api/endpoints';
import { lowStockPageSchema } from '../api/schemas';
import type { ProductsRepo } from './ProductsRepo';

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
}
