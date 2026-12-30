import type { ApiClient } from '@/core/api';
import { stockEndpoints } from '../api/endpoints';
import {
  inventorySchema,
  type StockAdjustRequest,
  stockAdjustRequestSchema,
  stockMovementPageSchema,
  stockImportResultSchema,
  stockMovementSchema,
} from '../api/schemas';
import type { StockRepo } from './StockRepo';

export const MOVEMENTS_PER_PAGE = 15;

export class HttpStockRepo implements StockRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  inventory(signal?: AbortSignal) {
    return this.#client.get(stockEndpoints.inventory, {
      schema: inventorySchema,
      ...(signal ? { signal } : {}),
    });
  }

  movements(productId: number, page: number, signal?: AbortSignal) {
    return this.#client.get(stockEndpoints.movements, {
      schema: stockMovementPageSchema,
      params: { product_id: productId, page, per_page: MOVEMENTS_PER_PAGE },
      ...(signal ? { signal } : {}),
    });
  }

  adjust(productId: number, request: StockAdjustRequest) {
    return this.#client.postWithMessage(stockEndpoints.adjust(productId), {
      schema: stockMovementSchema,
      body: stockAdjustRequestSchema.parse(request),
    });
  }

  exportProducts() {
    return this.#client.download(stockEndpoints.export);
  }

  importStock(file: File, save: boolean) {
    const form = new FormData();
    form.append('file', file);
    if (save) form.append('dry_run', '0');
    return this.#client.postWithMessage(stockEndpoints.import, {
      schema: stockImportResultSchema,
      params: { type: 'stock' },
      body: form,
    });
  }
}
